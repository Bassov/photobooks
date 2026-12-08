# review-f8-cf-relay-get

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item review-f8-cf-relay-get
Status: done

Outside code review, finding 8 (verifier narrowing): the Cloudflare relay (`src/worker/cfRelay.ts`) requires `Origin` equal to its own origin on every request, but a browser adds no `Origin` to a same-origin GET (Fetch standard: "basic" response tainting). Setup's first call, `GET /user/tokens/verify` (`src/publish/cfApi.ts`), gets 403 → `forbidden` → `token-rejected`, so guided hosting setup always says the token is wrong. Since `0b3a8927` (#597).

## Scope

- [x] The relay forwards a same-origin GET that carries `Sec-Fetch-Site: same-origin` and no `Origin`; a present `Origin` must still equal its own; POST/PUT without `Origin` and any request without `Sec-Fetch-Site: same-origin` stay 403 (`cfRelay.ts`, `cfRelay.test.ts`, cf-relay spec scenario).
- [x] Test: a browser-shaped GET (no `Origin`, `Sec-Fetch-Site: same-origin`, `Authorization`) through the relay is forwarded — fails on main, passes after; existing POST/PUT tests green. No real Cloudflare calls, no secrets, no new external integration.
- **Browser check:** N/A (Worker relay, no UI change; unit test sends the exact header set a browser sends).
