# rd-book-making-landing-flake

Tag: lite
Milestone: P5
Title: Bug: kit-next book making BM01 landing timing flakes
Status: done

## Scope

- [x] `e2e/kit-next-book-making.spec.ts` BM01 ("landing: 420 ms on the spring … sampled per frame", line ~299) fails intermittently locally: `lastRunning` 449.98 / 483.3 ms against `420 + 17` (2 of 24 under `--repeat-each=3`), with and without the carry-back change, so it is not caused by it. Find why the last running sample lands a frame or more past 437 ms (sampling vs the animation's own timeline, a late start) and make it deterministic; the test is not loosened.
- **Done when:** BM01 is green under `pnpm test:e2e:quiet e2e/kit-next-book-making.spec.ts --repeat-each=20` with the same 420 ms pin.
- **Browser check:** the making scenario's landing runs 420 ms on the spring.
