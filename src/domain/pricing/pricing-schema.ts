import { z } from "zod";

const decimalPrice = z.string().regex(/^\d+(\.\d+)?$/, "must be a non-negative decimal");

export const CreatePricingSchema = z.object({
  provider: z.string().min(1),
  model: z.string().min(1),
  inputPricePerMillion: decimalPrice,
  cachedInputPricePerMillion: decimalPrice,
  outputPricePerMillion: decimalPrice,
  /** USD per web search call. Omit or `"0"` when the model does not bill searches. */
  webSearchPricePerCall: decimalPrice.optional(),
  /**
   * USD per 1M prompt-cache write tokens (GPT-5.6+ 30m default is 1.25× input).
   * Omit to keep writes in the uncached input bucket (legacy models).
   */
  cacheWritePricePerMillion: decimalPrice.nullable().optional(),
  validFrom: z.string().datetime({ message: "validFrom must be ISO8601 UTC" }),
  validUntil: z.string().datetime({ message: "validUntil must be ISO8601 UTC" }).nullable().optional(),
  source: z.string().optional(),
});

export type CreatePricing = z.infer<typeof CreatePricingSchema>;

export const UpdatePricingSchema = CreatePricingSchema.partial().extend({
  id: z.string().uuid(),
});

export type UpdatePricing = z.infer<typeof UpdatePricingSchema>;

export interface PricingRecord {
  id: string;
  provider: string;
  model: string;
  inputPricePerMillion: string;
  cachedInputPricePerMillion: string;
  outputPricePerMillion: string;
  webSearchPricePerCall: string;
  cacheWritePricePerMillion: string | null;
  validFrom: string;
  validUntil: string | null;
  source: string | null;
  createdAt: string;
  updatedAt: string;
}
