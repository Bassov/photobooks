## Proposal

Task: thumb-urls-on-demand — A picture's address is made when a tile needs it (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- No change to which thumbs are asked for (#1549 drawn-tile asks, "not added" naming stay); no edit of `TrayHost.tsx`, `stripScroll.ts` or `e2e/polka-thumbs.spec.ts` (#1559).
- No spec delta: the URL's life is an internal detail of the hot cache.

### Delta / Risk

- A URL is made on the first `getThumbUrl` read and released by a deferred sweep once no listener and no DOM element holds it; risk: a drawn tile left without its URL (guarded by the scroll-there-and-back browser check).
