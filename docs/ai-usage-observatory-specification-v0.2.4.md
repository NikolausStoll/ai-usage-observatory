# AI Usage Observatory --- Specification v0.2.4

## Web Search Tool Usage Addendum

**Status:** Implementation specification addendum\
**Version:** 0.2.4\
**Base specification:** AI Usage Observatory Specification v0.2.3\
**Scope:** Ingest, store, price, and display provider web-search tool calls

---

# 1. Purpose

Some provider APIs (notably OpenAI Responses) can issue one or more web
searches during a single attempt. Each completed `web_search_call` is billed
as a tool fee (currently **$0.01 per call**), in addition to token usage.

The Observatory records the **call count** on the event and estimates cost
from a **per-call price** on the matching model pricing record.

Search-result tokens remain part of the existing token fields as reported by
the provider. This addendum does not parse or store individual queries.

---

# 2. Event usage

`usage.webSearchCalls` is an optional nullable non-negative integer: the
number of web-search tool invocations in this attempt.

-   Omit or `null` when the client did not observe a count (historical events).
-   Send `0` when the model supports search but none ran.
-   Send `N` when the provider `output` array contains `N` `web_search_call`
    items (or the equivalent for another provider).

The count is immutable telemetry, same as token fields.

---

# 3. Pricing

Each pricing record gains `webSearchPricePerCall` (USD decimal string, per
call). Existing records default to `"0"`.

Cost:

```
webSearchCost = (webSearchCalls ?? 0) × webSearchPricePerCall
totalCost     = inputCost + cachedInputCost + outputCost + webSearchCost
```

`webSearchCost` is materialized on the event (`web_search_cost`) using the
same decimal-string rules as other cost components.

JSON import (`schemaVersion: 1`) accepts optional `prices[].webSearchPricePerCall`.
Omitted values are treated as `"0.00"` for create, update, and unchanged
comparison.

---

# 4. Persistence

Migration `005_web_search.sql`:

| Location | Column | Type |
|---|---|---|
| `events` | `web_search_calls` | INTEGER, nullable |
| `events` | `web_search_cost` | TEXT, nullable (materialized) |
| `pricing` | `web_search_price_per_call` | TEXT NOT NULL DEFAULT `'0'` |

---

# 5. UI

-   Event detail: usage & cost row **Web search** (call count + cost); hero
    metric when the count is greater than zero.
-   Event list: sortable **Search** column; mobile cards show the count when
    greater than zero.
-   Dashboard: total search calls next to token totals when greater than zero.
-   Pricing catalogue and form: **Web search / call**.
