## Implementation

- [x] 1. Reproduce: `cfRelay.test.ts` "forwards a browser-shaped same-origin GET" (403 on main).
- [x] 2. Relay origin guard accepts a missing `Origin` on a same-origin GET only (`cfRelay.ts` `isSameOrigin`); POST/PUT without `Origin` stay 403 (tests).
- [x] 3. Spec delta: cf-relay "Cross-origin call" scenario names the GET-without-Origin case.

## Manual test scenarios

N/A — Worker relay, no UI; the unit test sends the exact browser header set.
