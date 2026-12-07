import { describe, expect, it } from "vitest";
import { CreatePricingSchema } from "../../src/domain/pricing/pricing-schema.js";
import { datetimeLocalToIso, isoToDatetimeLocal } from "../../src/lib/datetime-local.js";

describe("datetimeLocalToIso", () => {
  it("turns a datetime-local value into ISO-8601 UTC with seconds", () => {
    const iso = datetimeLocalToIso("2026-12-07T10:00");
    expect(iso).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(CreatePricingSchema.shape.validFrom.safeParse(iso).success).toBe(true);
    expect(new Date(iso!).getTime()).toBe(new Date("2026-12-07T10:00").getTime());
  });

  it("keeps seconds from the input", () => {
    const iso = datetimeLocalToIso("2026-12-07T10:00:30");
    expect(new Date(iso!).getTime()).toBe(new Date("2026-12-07T10:00:30").getTime());
    expect(CreatePricingSchema.shape.validFrom.safeParse(iso).success).toBe(true);
  });

  it("returns undefined for an empty value", () => {
    expect(datetimeLocalToIso("")).toBeUndefined();
  });
});

describe("isoToDatetimeLocal", () => {
  it("round-trips a minute-precision instant through the local input", () => {
    const stored = "2026-12-07T09:00:00.000Z";
    const local = isoToDatetimeLocal(stored);
    expect(local).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    expect(datetimeLocalToIso(local)).toBe(stored);
  });
});
