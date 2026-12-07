import { describe, it, expect, beforeEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "../../src/db/database.js";
import { createApplication } from "../../src/domain/applications/application-service.js";
import { ingestEvent, listEvents, getEvent } from "../../src/domain/events/event-service.js";

let db: Database.Database;

function makeEvent(
  overrides: Partial<Omit<typeof base, "status">> & {
    eventId: string;
    status?: "success" | "error";
    subjectId?: string;
    subjectLabel?: string;
  }
) {
  return { ...base, ...overrides };
}

const base = {
  eventId: "00000000-0000-4000-8000-000000000001",
  timestamp: "2026-09-09T12:00:00.000Z",
  durationMs: 1000,
  environment: "production",
  feature: "feat-a",
  operation: "op-1",
  operationId: "op-id-1",
  attemptNumber: 1,
  status: "success" as const,
  provider: "openai",
  requestedModel: "gpt-4",
};

beforeEach(() => {
  db = createTestDb();
  createApplication(db, "app-1", "App One");
  createApplication(db, "app-2", "App Two");
});

describe("listEvents", () => {
  it("returns empty list when no events", () => {
    const result = listEvents(db);
    expect(result.items).toHaveLength(0);
    expect(result.total).toBe(0);
  });

  it("lists events with application name", () => {
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000001" }), "app-1");
    const result = listEvents(db);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]!.applicationName).toBe("App One");
    expect(result.items[0]!.eventId).toBe("00000000-0000-4000-8000-000000000001");
  });

  it("filters by applicationId", () => {
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000001" }), "app-1");
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000002" }), "app-2");

    const r1 = listEvents(db, { applicationId: "app-1" });
    expect(r1.items).toHaveLength(1);
    expect(r1.items[0]!.applicationId).toBe("app-1");

    const r2 = listEvents(db, { applicationId: "app-2" });
    expect(r2.items).toHaveLength(1);
    expect(r2.items[0]!.applicationId).toBe("app-2");
  });

  it("filters by application name substring (case-insensitive)", () => {
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000001" }), "app-1");
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000002" }), "app-2");

    const r = listEvents(db, { application: "app o" });
    expect(r.items).toHaveLength(1);
    expect(r.items[0]!.applicationName).toBe("App One");
  });

  it("filters by status", () => {
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000001", status: "success" }), "app-1");
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000002", status: "error" }), "app-1");

    const r = listEvents(db, { status: "error" });
    expect(r.items).toHaveLength(1);
    expect(r.items[0]!.status).toBe("error");
  });

  it("filters by environment", () => {
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000001", environment: "production" }), "app-1");
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000002", environment: "staging" }), "app-1");

    const r = listEvents(db, { environment: "staging" });
    expect(r.items).toHaveLength(1);
  });

  it("filters by feature and operation", () => {
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000001", feature: "feat-a", operation: "op-1" }), "app-1");
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000002", feature: "feat-a", operation: "op-2" }), "app-1");
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000003", feature: "feat-b", operation: "op-1" }), "app-1");

    const byFeature = listEvents(db, { feature: "feat-a" });
    expect(byFeature.items).toHaveLength(2);

    const byPair = listEvents(db, { feature: "feat-a", operation: "op-2" });
    expect(byPair.items).toHaveLength(1);
    expect(byPair.items[0]!.operation).toBe("op-2");
  });

  it("filters by requested model", () => {
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000001", requestedModel: "gpt-4" }), "app-1");
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000002", requestedModel: "gpt-4.1-mini" }), "app-1");

    const r = listEvents(db, { requestedModel: "gpt-4.1-mini" });
    expect(r.items).toHaveLength(1);
    expect(r.items[0]!.requestedModel).toBe("gpt-4.1-mini");
  });

  it("includes subject fields in list items and filters by subjectLabel", () => {
    ingestEvent(
      db,
      makeEvent({
        eventId: "00000000-0000-4000-8000-000000000001",
        subjectId: "recipe:123",
        subjectLabel: "Kartoffelauflauf mit Paprika",
      }),
      "app-1"
    );
    ingestEvent(
      db,
      makeEvent({
        eventId: "00000000-0000-4000-8000-000000000002",
        subjectId: "book:1234",
        subjectLabel: "Project Hail Mary",
      }),
      "app-1"
    );
    ingestEvent(
      db,
      makeEvent({ eventId: "00000000-0000-4000-8000-000000000003" }),
      "app-1"
    );

    const all = listEvents(db);
    expect(all.items).toHaveLength(3);
    const withSubject = all.items.find(
      (i) => i.eventId === "00000000-0000-4000-8000-000000000001"
    )!;
    expect(withSubject.subjectId).toBe("recipe:123");
    expect(withSubject.subjectLabel).toBe("Kartoffelauflauf mit Paprika");
    const without = all.items.find(
      (i) => i.eventId === "00000000-0000-4000-8000-000000000003"
    )!;
    expect(without.subjectId).toBeNull();
    expect(without.subjectLabel).toBeNull();

    const byLabel = listEvents(db, { subjectLabel: "hail" });
    expect(byLabel.items).toHaveLength(1);
    expect(byLabel.items[0]!.subjectLabel).toBe("Project Hail Mary");

    const byPartial = listEvents(db, { subjectLabel: "paprika" });
    expect(byPartial.items).toHaveLength(1);
    expect(byPartial.items[0]!.subjectId).toBe("recipe:123");
  });

  it("returns filter facets from used values", () => {
    ingestEvent(
      db,
      makeEvent({
        eventId: "00000000-0000-4000-8000-000000000001",
        environment: "production",
        feature: "chat",
        operation: "complete",
        requestedModel: "gpt-4",
      }),
      "app-1"
    );
    ingestEvent(
      db,
      makeEvent({
        eventId: "00000000-0000-4000-8000-000000000002",
        environment: "staging",
        feature: "chat",
        operation: "stream",
        requestedModel: "gpt-4.1-mini",
      }),
      "app-2"
    );

    const { facets } = listEvents(db);
    expect(facets.applications.map((a) => a.name).sort()).toEqual(["App One", "App Two"]);
    expect(facets.environments).toEqual(["production", "staging"]);
    expect(facets.models).toEqual(["gpt-4", "gpt-4.1-mini"]);
    expect(facets.featureOps).toEqual([
      { feature: "chat", operation: "complete" },
      { feature: "chat", operation: "stream" },
    ]);
  });

  it("paginates correctly", () => {
    for (let i = 1; i <= 5; i++) {
      ingestEvent(
        db,
        makeEvent({
          eventId: `00000000-0000-4000-8000-00000000000${i}`,
          timestamp: `2026-09-09T12:0${i}:00.000Z`,
        }),
        "app-1"
      );
    }
    const p1 = listEvents(db, {}, 1, 2);
    expect(p1.items).toHaveLength(2);
    expect(p1.total).toBe(5);
    expect(p1.page).toBe(1);
    expect(p1.pageSize).toBe(2);

    const p2 = listEvents(db, {}, 2, 2);
    expect(p2.items).toHaveLength(2);

    const p3 = listEvents(db, {}, 3, 2);
    expect(p3.items).toHaveLength(1);
  });

  it("defaults to page size 100 and clamps oversized page sizes", () => {
    const def = listEvents(db);
    expect(def.pageSize).toBe(100);

    const clamped = listEvents(db, {}, 1, 5000);
    expect(clamped.pageSize).toBe(1000);
  });

  it("returns cost fields when priced", () => {
    db.prepare(`
      INSERT INTO pricing (id, provider, model, input_price_per_million, cached_input_price_per_million,
        output_price_per_million, valid_from, valid_until, created_at, updated_at)
      VALUES ('p1', 'openai', 'gpt-4', '3.0', '1.5', '6.0', '2026-01-01T00:00:00.000Z', NULL,
        '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')
    `).run();

    ingestEvent(
      db,
      { ...base, eventId: "00000000-0000-4000-8000-000000000001", usage: { inputTokens: 1000, outputTokens: 500, cachedInputTokens: null, reasoningTokens: null, totalTokens: 1500 } },
      "app-1"
    );

    const r = listEvents(db);
    expect(r.items[0]!.totalCost).not.toBeNull();
    expect(r.items[0]!.pricingId).toBe("p1");
  });

  it("includes cached input tokens in list items", () => {
    ingestEvent(
      db,
      {
        ...base,
        eventId: "00000000-0000-4000-8000-000000000001",
        usage: {
          inputTokens: 1000,
          outputTokens: 100,
          cachedInputTokens: 400,
          reasoningTokens: null,
          totalTokens: 1100,
        },
      },
      "app-1"
    );

    const r = listEvents(db);
    expect(r.items[0]!.cachedInputTokens).toBe(400);
    expect(r.items[0]!.reasoningTokens).toBeNull();
  });

  it("includes reasoning tokens in list items", () => {
    ingestEvent(
      db,
      {
        ...base,
        eventId: "00000000-0000-4000-8000-000000000001",
        usage: {
          inputTokens: 100,
          outputTokens: 309,
          reasoningTokens: 265,
        },
      },
      "app-1"
    );

    const r = listEvents(db);
    expect(r.items[0]!.outputTokens).toBe(309);
    expect(r.items[0]!.reasoningTokens).toBe(265);
  });

  it("includes web search calls in list items", () => {
    ingestEvent(
      db,
      {
        ...base,
        eventId: "00000000-0000-4000-8000-000000000001",
        usage: {
          inputTokens: 100,
          outputTokens: 10,
          webSearchCalls: 5,
        },
      },
      "app-1"
    );

    const r = listEvents(db);
    expect(r.items[0]!.webSearchCalls).toBe(5);
  });

  it("defaults to timestamp desc order", () => {
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000001", timestamp: "2026-09-09T12:01:00.000Z" }), "app-1");
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000002", timestamp: "2026-09-09T12:03:00.000Z" }), "app-1");
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000003", timestamp: "2026-09-09T12:02:00.000Z" }), "app-1");

    const r = listEvents(db);
    expect(r.items.map((i) => i.eventId)).toEqual([
      "00000000-0000-4000-8000-000000000002",
      "00000000-0000-4000-8000-000000000003",
      "00000000-0000-4000-8000-000000000001",
    ]);
  });

  it("sorts by requested model ascending", () => {
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000001", requestedModel: "gpt-4" }), "app-1");
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000002", requestedModel: "claude-3" }), "app-1");
    ingestEvent(db, makeEvent({ eventId: "00000000-0000-4000-8000-000000000003", requestedModel: "gpt-3.5" }), "app-1");

    const r = listEvents(db, { sortBy: "requestedModel", sortDir: "asc" });
    expect(r.items.map((i) => i.requestedModel)).toEqual(["claude-3", "gpt-3.5", "gpt-4"]);
  });
});

describe("getEvent", () => {
  it("returns null for unknown event", () => {
    expect(getEvent(db, "nonexistent")).toBeNull();
  });

  it("returns full event detail with parsed JSON", () => {
    ingestEvent(db, {
      ...base,
      eventId: "00000000-0000-4000-8000-000000000001",
      metadata: { foo: "bar" },
      metrics: { confidence: 0.9 },
    }, "app-1");

    const ev = getEvent(db, "00000000-0000-4000-8000-000000000001");
    expect(ev).not.toBeNull();
    expect(ev!["metadata"]).toEqual({ foo: "bar" });
    expect(ev!["metrics"]).toEqual({ confidence: 0.9 });
  });
});
