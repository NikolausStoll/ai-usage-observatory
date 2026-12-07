# AI Usage Observatory --- Specification v0.2.5

## Prompt Cache Write Pricing Addendum

**Status:** Implementation specification addendum\
**Version:** 0.2.5\
**Base specification:** AI Usage Observatory Specification v0.2.4\
**Scope:** Ingest, store, price, and display prompt-cache write tokens

---

# 1. Purpose

GPT-5.6 and later bill prompt-cache **writes** at a higher rate than
uncached input (OpenAI: 1.25× for 30-minute TTL, 2.5× for 12-hour TTL).
Cache **reads** remain the existing cheaper `cachedInputTokens` bucket.

Writes are a **subset of** `inputTokens`, not an extra count. The
Observatory must not parse `rawUsage` to infer them.

---

# 2. Event usage

`usage.cacheWriteTokens` is an optional nullable non-negative integer.

Clients map OpenAI `prompt_tokens_details.cache_write_tokens` (or the
equivalent). Typical split:

```
inputTokens = uncached + cachedInputTokens + cacheWriteTokens
```

Unknown remains `null`, not `0`.

---

# 3. Pricing

Each pricing record may set `cacheWritePricePerMillion` (USD decimal
string). Existing records leave it **null**.

-   **Null:** writes stay in the uncached input bucket (legacy models).
-   **Set:** `uncached = max(input − cached − cacheWrite, 0)` and writes
    are billed at the write price.

Use the 30-minute or 12-hour rate that matches how the application
requests cache TTL. Two write prices per record are out of scope here.

---

# 4. Persistence

Migration `006_cache_write.sql`:

| Location | Column | Type |
|---|---|---|
| `events` | `cache_write_tokens` | INTEGER, nullable |
| `events` | `cache_write_cost` | TEXT, nullable (null when write price unset) |
| `pricing` | `cache_write_price_per_million` | TEXT, nullable |
