# bookstore-yield-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item bookstore-yield-flake
Status: done

## Scope

- [ ] `src/editor/bookStore.test.ts` "a cheap flush doubles the batch to 8 → one yield" (red under CI load on #1136 run 49249630332 and #1139 run 49249621338) controls the clock the gallery flush measures, so the cheap flush is cheap by construction; the assert stays `toHaveBeenCalledTimes(1)`.
- [ ] A slow-flush case: the batch does not double → two yields.
- [ ] Other unit asserts on the same batch / yield count that read real time are fixed the same way and listed in the PR body.
- **Done when:** `bookStore.test.ts` passes 30/30 runs locally and with the CPU loaded (two parallel vitest runs); slow-path case added; no product code change.
- **Browser check:** none (unit tests only).
- **Hard nos:** test files only; no edit to `src/editor/bookStore.ts` (open PR #1136 edits it), `src/editor/projectSession.ts`, `src/editor/session/**`, `src/polka/**`, `uikit/**`.
