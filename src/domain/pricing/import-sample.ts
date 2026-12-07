import type { PricingImportFile } from "./import-schema.js";

/** Starter file shown on the Pricing page. Open interval: omit validUntil. */
export const pricingImportSample: PricingImportFile = {
  schemaVersion: 1,
  provider: "openai",
  source: "https://developers.openai.com/api/docs/pricing",
  prices: [
    {
      model: "gpt-6-luna",
      validFrom: "2026-09-22T00:00:00.000Z",
      inputPerMillion: "0.10",
      cachedInputPerMillion: "0.01",
      outputPerMillion: "0.50",
      webSearchPricePerCall: "0.01",
      cacheWritePerMillion: "0.125",
    },
  ],
};

export const pricingImportSampleJson = JSON.stringify(pricingImportSample, null, 2);
