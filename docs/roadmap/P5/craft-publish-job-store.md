# craft-publish-job-store

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item craft-publish-job-store
Status: done

## Scope

Move the Publish store onto the shared job store factory `createJobStore` (craft review step 3, comment 7), so Publish, Print and Export site run their long jobs through one tested state machine. Refactor without behaviour change.

- [x] `src/editor/publish/publishStore.ts` builds on `createJobStore`; its public exports keep names and behaviour (callers unchanged). `src/editor/export/jobStore.ts` gains an optional, backwards-compatible `expires` state predicate (Publish arms the expiry on `done` only); `exportSiteStore.ts` and `printStore.ts` unchanged.
- [x] Existing Publish tests pass unchanged; a unit test covers the lifecycle through the factory (start, progress, done, failed, seen, a second start after an outcome).
- **Browser check:** none (no UI change); `pnpm test:e2e:changed:quiet` green.
