# Phase 3: capacity and provider protection

Status: implemented locally. The visitor beta gate remains active until Phase 4.

## What changed

- Six public weather or search routes now have per-process minute and concurrent-work ceilings. A full route returns HTTP 429 with `Retry-After: 30` before contacting an upstream service. The total active work across these routes is limited to 12 per Node process. The owner database is not required to serve forecasts or enforce these local guards.
- Route ceilings are deliberately conservative starting values: outdoor details 90/minute and 4 active; location naming 60/3; address search 30/2; radar warnings 90/4; storm objects 30/2; Santa 60/2. They apply to all visitors together within one Node process, without an IP identifier. They are not provider contract limits.
- The fixed storm-object feed now collapses concurrent requests and reuses a successful result for 60 seconds. Browser weather response cache entries are capped at 256. Outdoor details only accept dates near the forecast horizon, and the client refreshes them at most every 30 minutes while visible, with a shorter retry after errors.
- The owner usage page shows aggregate completed and rejected route work from the last 24 hours. These counters are batched to the existing `operational_counters` table; a database outage can omit metrics but cannot interrupt forecasts. No client IP, search, coordinate, or request URL is written to that table.

## Launch checks for Phase 4

1. Confirm the actual Hostinger plan, Node process count, memory/CPU allocation, and whether the app runs independent replicas. The route ceilings are **per process**, so more workers multiply the aggregate ceiling. Independent replicas also need shared session storage and a stronger distributed rate limit before public launch.
2. Apply Phase 1 and 2 migrations, enroll the owner passkey, schedule daily pruning, rehearse a live backup restore, and check the private data directory remains persistent across deployments.
3. On a staging deployment, exercise every route and weather mode with concurrent visitors. Check 429 responses, upstream 429s, latency, memory, CPU, and database connection pressure. Adjust the conservative ceilings to measured capacity. Verify Hostinger's proxy and access-log behavior.
4. The browser's weather budget remains per browser. Public NWS, Open-Meteo, NOAA, and other direct browser requests do not pass through the Hostinger Node process. Optional paid-provider keys belong to each visitor and are not pooled. If a shared provider account or key is introduced, move that traffic behind a shared server quota before enabling it publicly.

Local checks include route rejection tests, storm-feed concurrent/cache tests, the full test suite, TypeScript, and a production build. This phase does not deploy, remove the visitor gate, or make the final GitHub commit.
