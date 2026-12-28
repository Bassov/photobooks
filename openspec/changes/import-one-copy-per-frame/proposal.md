## Proposal

Task: import-one-copy-per-frame — A big import copies the photo records once per frame, not once per photo (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- The book file's format, the tray's drawing, the folder walk.
- Patches outside an import: applied at once, as before.

### Delta / Risk

- Two one-line reader/save hooks outside the lane (`jpegHeadPass.ts` meta check, `projectSession.ts` save and leave copy) so they see or apply the waiting patches; no spec delta (internal pacing only).
