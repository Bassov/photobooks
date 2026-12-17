# prepush-unit-load

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item prepush-unit-load
Status: done

## Scope

- [ ] The local unit step (`scripts/unit-changed.mjs`, run by `check:fast` and the pre-push hook) passes `--maxWorkers` from the free CPUs: `availableParallelism − loadavg`, at most Vitest's default (CPUs − 1), at least a quarter of the CPUs (min 1). CI (`pnpm test:coverage`) is untouched.
- [ ] Tests slow on an idle host (>1 s) that time out under load get lighter, never a global timeout raise, skip or retry:
  - `libraryDocument.test.ts`, `pageNumbers.test.ts` PBT: the local run (FC_NUM_RUNS outside CI) uses the local run count; CI keeps 1000.
  - `EditorShell.test.tsx` crop test: seed the book before the first render (one cold mount, not two).
  - `App.test.tsx`: the editor chunk is imported and mounted once in `beforeAll`, so the first test's default 1 s `waitFor` sees a warm mount (no timeout raise).
  - `jpegHead.test.ts`, `processPhoto.test.ts`: fixtures written once per file, not five node processes per test.
  - `rootTree.test.tsx`: the specimen chunk is imported in `beforeAll`, as `App.test.tsx` does for the editor.
  - `thumbCache.test.ts` 8-ids-per-frame: a still clock, so the 3 ms budget does not end the frame first.
- **Done when:** the hook's unit step on the full suite passes at loadavg ≈ 2× nproc (load spikes past ~3.5× still time out other heavy React tests: listed in the PR); idle duration not worse (same worker count when idle); CI unchanged.
- **Browser check:** none (test tooling only).
