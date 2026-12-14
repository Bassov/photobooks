# bookstore-yield-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item bookstore-yield-flake
Status: done

## Scope

- [x] `src/editor/bookStore.test.ts` "a cheap flush doubles the batch to 8 → one yield" (red under CI load on #1136 run 49249630332 and #1139 run 49249621338) controls the clock the gallery flush measures, so the cheap flush is cheap by construction; the assert stays `toHaveBeenCalledTimes(1)`.
- [x] A slow-flush case: the batch does not double → two yields.
- [x] Other unit asserts on the same batch / yield count that read real time are fixed the same way and listed in the PR body.
- **Done when:** `bookStore.test.ts` passes 30/30 runs locally and with the CPU loaded (two parallel vitest runs); slow-path case added; no product code change.
- **Browser check:** none (unit tests only).
- **Hard nos:** test files only; no edit to `src/editor/bookStore.ts` (open PR #1136 edits it), `src/editor/projectSession.ts`, `src/editor/session/**`, `src/polka/**`, `uikit/**`.

## Done

- The drain test freezes `performance.now` (cost 0 ms → doubles → one yield); a new slow-flush test adds 50 ms per publish (batch holds at 4 → two yields). The flush-pace describe already drove its own clock; no other real-clock batch asserts found. `--repeats 29` (30 runs): 30/30 idle and 30/30 beside two parallel vitest runs.
