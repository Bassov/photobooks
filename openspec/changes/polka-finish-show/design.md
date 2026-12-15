## Decisions

1. `shows.ts`: `goOf(shown)`: `spread:<p>` goes to one spread, `book:<p>` to the whole book, a named place reads
   `places()` (all five `null` on main: stand-ins or absent). `rowsFor(rows)`: a null place loses `shows`; a null
   row with pages (`missing`) keeps it and `finish.css` hides its `Show`, so the pages stand at the right edge as
   the kit's.
2. The kit's `onShow` gets only the `Shown`: FinishHost takes the first listed row with it.
3. One page: the row's `spreadId` / `itemId`, else the page's spread and no frame. The old check's rows carry no
   ids, so `useCheck` finds them with core `preflight(book, profile)` (called, not edited; pure), only when a row
   has one page.
4. Closing by `Show`: FinishHost's `closeThen(after)` runs `after` in place of focusing Finish, once the frame is
   no longer `inert`. One page: `open`, `pickFrame`, focus the table. Several pages: `back()`, `reveal(first)`.
5. `reveal.ts`: the whole book's `listitem` whose name holds the page, scrolled to the middle; retried on a few
   animation frames while the plan renders.

## Touch-set & Test Plan

- Files: `src/polka/finish/shows.ts`, `src/polka/finish/reveal.ts`, `src/polka/finish/FinishHost.tsx`,
  `src/polka/finish/useCheck.ts` (rows keep their ids; `NOT_BUILT` moves to `shows.ts`),
  `src/polka/finish/finish.css` (hides a null row's `Show`; no new tokens), `e2e/polka-finish-show.spec.ts`.
- Reuse: `view.ts`, kit `shownOf`, core `preflight`, `finishRuns.sheetClosed`.
- Tests: unit `shows`, `reveal`, `useCheck` (ids), `FinishHost` (`onShow`, focus); e2e W1 (paint, focus), W2,
  W3 (paint), W4.
