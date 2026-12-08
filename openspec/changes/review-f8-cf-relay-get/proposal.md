## Proposal

Roadmap: `docs/roadmap/P5/review-f8-cf-relay-get.md` (scope / Done when / Browser / Perf SoT).

### Scope out

- `cfApi.ts` / `provision.ts` unchanged: pages cannot set `Origin`, so the relay is fixed.
- Browsers without `Sec-Fetch-Site` (Safari < 16.4) stay refused.

### Delta / Risk

- Security: a missing `Origin` is accepted only on GET with browser-set `Sec-Fetch-Site: same-origin`; cross-site pages cannot forge it, and cross-origin GETs with `Authorization` need a preflight the relay never grants.
