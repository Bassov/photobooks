## Decisions

1. `isSameOrigin` requires `Sec-Fetch-Site: same-origin` first (browser-set, unforgeable by a page). A present `Origin` must equal the relay's origin; an absent `Origin` passes only for `GET` (the Fetch standard omits it for same-origin GET/HEAD; the allowlist has no HEAD). Every non-GET (POST/PUT/DELETE) still needs a matching `Origin`.
2. Security: no new trust; the check order stays first in `handleCfRelay`, before route match, body read and upstream call. Non-browser clients could always forge both headers; the relay's real guards (allowlist, closed body schemas, token never echoed) are unchanged.
3. Callers: every GET the editor sends through `cfApi.request` (`/user/tokens/verify`, `/accounts`, `/zones`, `/accounts/:a/r2/buckets…`, token lookup) is fixed by the one guard; no per-route change.

## Touch-set & Test Plan

| File                                                             | Why                                                                                                                      |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `src/worker/cfRelay.ts`                                          | origin guard                                                                                                             |
| `src/worker/cfRelay.test.ts`                                     | browser-shaped GET forwarded (fails on main); POST/PUT without `Origin`, no-Origin cross-site / missing fetch site → 403 |
| `openspec/changes/review-f8-cf-relay-get/specs/cf-relay/spec.md` | scenario wording for the missing `Origin`                                                                                |

- Reuse: existing `relay()` / `relayRequest()` helpers (`null` drops a header).
- Tests: unit only (Worker path, no UI); existing PBT for foreign origin / fetch site stays green. No e2e covers setup against the relay.
