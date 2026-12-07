-- Web search tool usage (count of provider web_search_call items) and per-call price.

ALTER TABLE events ADD COLUMN web_search_calls INTEGER;
ALTER TABLE events ADD COLUMN web_search_cost TEXT;

ALTER TABLE pricing ADD COLUMN web_search_price_per_call TEXT NOT NULL DEFAULT '0';
