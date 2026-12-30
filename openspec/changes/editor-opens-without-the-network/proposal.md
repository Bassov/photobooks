## Proposal

Task: editor-opens-without-the-network — Choosing a folder opens the editor at once on a slow connection too (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- No worker starts earlier than today, no service worker, no look change.
- Worker creation (`scanClient.ts` and the other factories) and `vite.config.ts` stay as they are.

### Delta / Risk

- A prefetched file is reused only while it is fresh: hashed `/assets/*` get `Cache-Control: immutable` in `public/_headers`; the e2e preview server mirrors that rule.
- Security: headers file touched (cache policy only, no CSP/COOP/COEP change); prefetch is same-origin, `script-src 'self'` holds.
