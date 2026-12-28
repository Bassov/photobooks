## Proposal

Task: public-site-only-shown-photos — A published book holds no names of photos it does not show (scope / Done when / Browser check: `.cache/agent/task.md`).

### Scope out

- The library's `published.json` and draft books: unchanged (they never leave the disk).
- The look of the site, the publish flow, the viewer.

### Delta / Risk

- The site book numbers its shown photos `photo-1`, … in reading order (no content hash: a photo without files must not be named). Ids link nothing, so a republish keeps page and picture paths. No spec delta: `site-export` already forbids file names leaving the library.
- Security: privacy of exported data (file names, folder paths); no new surface.
