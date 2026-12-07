-- Prompt-cache write tokens (subset of input) and per-million write price.
-- Write price is nullable: unset means writes stay in the uncached input bucket.

ALTER TABLE events ADD COLUMN cache_write_tokens INTEGER;
ALTER TABLE events ADD COLUMN cache_write_cost TEXT;

ALTER TABLE pricing ADD COLUMN cache_write_price_per_million TEXT;
