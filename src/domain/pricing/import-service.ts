import Decimal from "decimal.js";
import type Database from "better-sqlite3";
import {
  type PricingImportFile,
  type PricingImportEntry,
} from "./import-schema.js";
import { createPricing, getPricing, updatePricing } from "./pricing-service.js";

// ─── Preview types ────────────────────────────────────────────────────────────

export interface PreviewEntry {
  entry: PricingImportEntry;
  provider: string;
  status: "new" | "unchanged" | "supersede" | "conflict";
  conflictReason?: string;
  existingId?: string;
}

export interface ImportPreview {
  provider: string;
  source?: string;
  entries: PreviewEntry[];
  totalNew: number;
  totalUnchanged: number;
  totalSupersede: number;
  totalConflicts: number;
}

// ─── Preview ─────────────────────────────────────────────────────────────────

interface ExistingPricingRow {
  id: string;
  input_price_per_million: string;
  cached_input_price_per_million: string;
  output_price_per_million: string;
  web_search_price_per_call: string;
  cache_write_price_per_million: string | null;
  valid_from: string;
  valid_until: string | null;
}

export function previewImport(
  db: Database.Database,
  importFile: PricingImportFile
): ImportPreview {
  const { provider, source, prices } = importFile;

  const entries: PreviewEntry[] = prices.map((entry) => {
    const existing = db
      .prepare(
        `SELECT id, input_price_per_million, cached_input_price_per_million,
                output_price_per_million, web_search_price_per_call,
                cache_write_price_per_million, valid_from, valid_until
         FROM pricing
         WHERE provider = ? AND model = ?`
      )
      .all(provider, entry.model) as ExistingPricingRow[];

    return classifyEntry(provider, entry, existing);
  });

  // Two rows cannot both close the same open record.
  const supersedeCounts = new Map<string, number>();
  for (const item of entries) {
    if (item.status === "supersede" && item.existingId) {
      supersedeCounts.set(item.existingId, (supersedeCounts.get(item.existingId) ?? 0) + 1);
    }
  }
  for (const item of entries) {
    if (item.status === "supersede" && item.existingId && (supersedeCounts.get(item.existingId) ?? 0) > 1) {
      item.status = "conflict";
      item.conflictReason = "Multiple import rows would replace the same open record";
    }
  }

  return {
    provider,
    source,
    entries,
    totalNew: entries.filter((e) => e.status === "new").length,
    totalUnchanged: entries.filter((e) => e.status === "unchanged").length,
    totalSupersede: entries.filter((e) => e.status === "supersede").length,
    totalConflicts: entries.filter((e) => e.status === "conflict").length,
  };
}

// ─── Execute ──────────────────────────────────────────────────────────────────

export function executeImport(
  db: Database.Database,
  importFile: PricingImportFile
): number {
  const preview = previewImport(db, importFile);

  if (preview.totalConflicts > 0) {
    const models = preview.entries
      .filter((e) => e.status === "conflict")
      .map((e) => `${e.entry.model}: ${e.conflictReason}`)
      .join("; ");
    throw new Error(`Import aborted: conflicts must be resolved first. ${models}`);
  }

  const actionable = preview.entries.filter((e) => e.status === "new" || e.status === "supersede");
  if (actionable.length === 0) return 0;

  const doImport = db.transaction(() => {
    for (const item of actionable) {
      if (item.status === "supersede" && item.existingId) {
        applySupersede(db, importFile, item);
      } else {
        createImportedPricing(db, importFile, item.entry);
      }
    }
    return actionable.length;
  });

  return doImport();
}

function createImportedPricing(
  db: Database.Database,
  importFile: PricingImportFile,
  entry: PricingImportEntry
) {
  createPricing(db, {
    provider: importFile.provider,
    model: entry.model,
    inputPricePerMillion: entry.inputPerMillion,
    cachedInputPricePerMillion: entry.cachedInputPerMillion,
    outputPricePerMillion: entry.outputPerMillion,
    webSearchPricePerCall: entry.webSearchPricePerCall ?? "0",
    cacheWritePricePerMillion: entry.cacheWritePerMillion ?? null,
    validFrom: entry.validFrom,
    validUntil: entry.validUntil ?? null,
    source: importFile.source,
  });
}

/**
 * Close the open record at the new start, then insert the new open record.
 * When the new start equals the old start, replace the prices in place so
 * the old interval does not collapse to zero length.
 */
function applySupersede(
  db: Database.Database,
  importFile: PricingImportFile,
  item: PreviewEntry
) {
  const existingId = item.existingId;
  if (!existingId) return;
  const existing = getPricing(db, existingId);
  if (!existing) throw new Error(`Pricing record ${existingId} not found`);

  if (instant(existing.validFrom) === instant(item.entry.validFrom)) {
    updatePricing(db, existingId, {
      inputPricePerMillion: item.entry.inputPerMillion,
      cachedInputPricePerMillion: item.entry.cachedInputPerMillion,
      outputPricePerMillion: item.entry.outputPerMillion,
      webSearchPricePerCall: item.entry.webSearchPricePerCall ?? "0",
      cacheWritePricePerMillion: item.entry.cacheWritePerMillion ?? null,
      source: importFile.source,
    });
    return;
  }

  updatePricing(db, existingId, { validUntil: item.entry.validFrom });
  createImportedPricing(db, importFile, item.entry);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Open-ended overlap rules:
 * - Same three prices as the single overlapping open record → unchanged (skip),
 *   even when the import starts earlier. The existing window is left as-is.
 * - Different prices, import is open-ended, and it starts at or after the open
 *   record → supersede (close the old record at the new start, or replace prices
 *   in place when the starts match).
 * - Import starts before that open record and prices differ → conflict. History
 *   before the existing start is not rewritten.
 * - Import has its own end while overlapping an open record → conflict, so a
 *   gap is not left after the imported window.
 * - Any overlapping closed record, or more than one overlapping record → conflict.
 */
function classifyEntry(
  provider: string,
  entry: PricingImportEntry,
  existing: ExistingPricingRow[]
): PreviewEntry {
  const validUntil = entry.validUntil ?? null;

  const exactMatch = existing.find(
    (r) =>
      instant(r.valid_from) === instant(entry.validFrom) &&
      (r.valid_until === null ? validUntil === null : validUntil !== null && instant(r.valid_until) === instant(validUntil)) &&
      samePrices(entry, r)
  );
  if (exactMatch) {
    return { entry, provider, status: "unchanged", existingId: exactMatch.id };
  }

  const overlapping = existing.filter((r) =>
    intervalsOverlap(entry.validFrom, validUntil, r.valid_from, r.valid_until)
  );
  if (overlapping.length === 0) {
    return { entry, provider, status: "new" };
  }

  const openOverlaps = overlapping.filter((r) => r.valid_until === null);
  const closedOverlaps = overlapping.filter((r) => r.valid_until !== null);
  if (closedOverlaps.length > 0 || openOverlaps.length !== 1) {
    const conflict = overlapping[0]!;
    return conflictEntry(provider, entry, conflict);
  }

  const open = openOverlaps[0]!;
  if (samePrices(entry, open)) {
    return { entry, provider, status: "unchanged", existingId: open.id };
  }

  const importIsOpen = validUntil === null;
  const importStart = instant(entry.validFrom);
  const openStart = instant(open.valid_from);
  if (!importIsOpen) {
    return {
      entry,
      provider,
      status: "conflict",
      existingId: open.id,
      conflictReason: `Closed import overlaps open record [${open.valid_from}, ∞)`,
    };
  }
  if (importStart < openStart) {
    return {
      entry,
      provider,
      status: "conflict",
      existingId: open.id,
      conflictReason: `Import starts before open record [${open.valid_from}, ∞)`,
    };
  }

  return { entry, provider, status: "supersede", existingId: open.id };
}

function conflictEntry(
  provider: string,
  entry: PricingImportEntry,
  conflict: ExistingPricingRow
): PreviewEntry {
  const conflictRange = `[${conflict.valid_from}, ${conflict.valid_until ?? "∞"})`;
  return {
    entry,
    provider,
    status: "conflict",
    conflictReason: `Overlaps existing record ${conflictRange}`,
    existingId: conflict.id,
  };
}

function samePrices(entry: PricingImportEntry, row: ExistingPricingRow): boolean {
  const webSearch = entry.webSearchPricePerCall ?? "0";
  return (
    new Decimal(entry.inputPerMillion).eq(row.input_price_per_million) &&
    new Decimal(entry.cachedInputPerMillion).eq(row.cached_input_price_per_million) &&
    new Decimal(entry.outputPerMillion).eq(row.output_price_per_million) &&
    new Decimal(webSearch).eq(row.web_search_price_per_call ?? "0") &&
    sameOptionalDecimal(entry.cacheWritePerMillion, row.cache_write_price_per_million)
  );
}

function sameOptionalDecimal(a: string | undefined, b: string | null | undefined): boolean {
  const left = a == null || a === "" ? null : a;
  const right = b == null || b === "" ? null : b;
  if (left == null && right == null) return true;
  if (left == null || right == null) return false;
  return new Decimal(left).eq(right);
}

function instant(iso: string): number {
  return new Date(iso).getTime();
}

function intervalsOverlap(
  aFrom: string,
  aUntil: string | null,
  bFrom: string,
  bUntil: string | null
): boolean {
  // [aFrom, aUntil) overlaps [bFrom, bUntil) iff aFrom < bUntil AND bFrom < aUntil
  const aStart = instant(aFrom);
  const bStart = instant(bFrom);
  const aEnd = aUntil === null ? Number.POSITIVE_INFINITY : instant(aUntil);
  const bEnd = bUntil === null ? Number.POSITIVE_INFINITY : instant(bUntil);
  return aStart < bEnd && bStart < aEnd;
}
