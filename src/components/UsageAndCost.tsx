import { formatCostCents, formatCostPrecise } from "../lib/format-cost.js";

interface UsageAndCostProps {
  inputTokens: number | null;
  cachedInputTokens: number | null;
  cacheWriteTokens: number | null;
  outputTokens: number | null;
  reasoningTokens: number | null;
  totalTokens: number | null;
  webSearchCalls: number | null;
  inputCost: string | null;
  cachedInputCost: string | null;
  cacheWriteCost: string | null;
  outputCost: string | null;
  webSearchCost: string | null;
  totalCost: string | null;
}

function fmtTokens(n: number | null): string {
  if (n === null) return "—";
  return n.toLocaleString();
}

type Row = {
  label: string;
  amount: number | null;
  amountSuffix?: string;
  cost: string | null;
  total?: boolean;
  nested?: boolean;
  costDash?: boolean;
};

/** Uncached prompt tokens billed at input price (writes subtracted only when priced separately). */
function uncachedInputTokens(
  inputTokens: number | null,
  cachedInputTokens: number | null,
  cacheWriteTokens: number | null,
  cacheWriteCost: string | null
): number | null {
  if (inputTokens == null) return null;
  const cached = cachedInputTokens ?? 0;
  const writes = cacheWriteCost != null ? (cacheWriteTokens ?? 0) : 0;
  return Math.max(inputTokens - cached - writes, 0);
}

export function UsageAndCost({
  inputTokens,
  cachedInputTokens,
  cacheWriteTokens,
  outputTokens,
  reasoningTokens,
  totalTokens,
  webSearchCalls,
  inputCost,
  cachedInputCost,
  cacheWriteCost,
  outputCost,
  webSearchCost,
  totalCost,
}: UsageAndCostProps) {
  const rows: Row[] = [
    {
      label: "Input",
      amount: uncachedInputTokens(inputTokens, cachedInputTokens, cacheWriteTokens, cacheWriteCost),
      cost: inputCost,
    },
    {
      label: "Cache write",
      amount: cacheWriteTokens,
      cost: cacheWriteCost,
      nested: true,
      costDash: cacheWriteCost == null,
    },
    { label: "Cached", amount: cachedInputTokens, cost: cachedInputCost, nested: true },
    { label: "Output", amount: outputTokens, cost: outputCost },
    {
      label: "Reasoning",
      amount: reasoningTokens,
      cost: null,
      nested: true,
      costDash: true,
    },
    {
      label: "Web search",
      amount: webSearchCalls,
      amountSuffix: webSearchCalls != null ? (webSearchCalls === 1 ? " call" : " calls") : undefined,
      cost: webSearchCost,
    },
    { label: "Total", amount: totalTokens, cost: totalCost, total: true },
  ];

  return (
    <section className="event-usage-cost" aria-label="Usage and cost">
      <h2 className="section-title">Usage &amp; Cost</h2>
      <div className="usage-cost-table" role="table">
        <div className="usage-cost-table__head" role="row">
          <span className="usage-cost-table__cell usage-cost-table__cell--type" role="columnheader">
            Type
          </span>
          <span className="usage-cost-table__cell usage-cost-table__cell--num" role="columnheader">
            Amount
          </span>
          <span className="usage-cost-table__cell usage-cost-table__cell--num" role="columnheader">
            Cost
          </span>
        </div>
        {rows.map((row) => (
          <div
            key={row.label}
            className={`usage-cost-table__row${row.total ? " usage-cost-table__row--total" : ""}${row.nested ? " usage-cost-table__row--nested" : ""}`}
            role="row"
          >
            <span className="usage-cost-table__cell usage-cost-table__cell--type" role="cell">
              {row.label}
            </span>
            <span
              className={`usage-cost-table__cell usage-cost-table__cell--num mono num${row.amount === null ? " text-muted" : ""}`}
              role="cell"
            >
              {fmtTokens(row.amount)}
              {row.amountSuffix ? (
                <span className="text-muted" style={{ fontWeight: 400 }}>
                  {row.amountSuffix}
                </span>
              ) : null}
            </span>
            <span
              className={`usage-cost-table__cell usage-cost-table__cell--num mono num${row.costDash || row.cost == null ? " text-muted" : ""}`}
              role="cell"
              title={row.costDash ? undefined : formatCostPrecise(row.cost) || undefined}
            >
              {row.costDash ? "—" : formatCostCents(row.cost)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
