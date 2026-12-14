# polka-page-number-place

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-page-number-place
Status: done

## Scope

`[prep]` P37a of `rd-prod-w5` (spec §2 R3 and R4, §4 P37a, §8 P37c, §10), with an openspec proposal. Core only, no
UI: P37c (Book settings' `Show` and `Position`) is the caller. D8 override: no interface size. Touches only
`src/core/schema.ts`, `src/core/pageNumbers.ts`, `src/core/ops/applyBookOp.ts`, `src/editor/bookHistory.ts` and
their tests.

- [x] `pageNumbering.position?: PageNumberPosition` (the masters' place type). Absent: nothing is written on open
      (R4); a master saved with its own place keeps it.
- [x] Reading the book's place: `pageNumbering.position`, else the default master's place, else `outer`.
- [x] Op `setBookPageNumbers { show?: boolean; position?: PageNumberPosition }`, one undo step. `position` writes
      the book's place and the place of every master that shows numbers; `show: false` hides numbers on every
      master; `show: true` shows them on every master at the book's place. A book with no master behaves as
      today's inspector (`BookSettingsPageNumbers`) does.
- [x] Step word for P09a's table (`stepWords.ts` is not on main): named in the PR body, not created here.
- **Browser check:** none (no UI; P37c draws Show and Position).

## Done when

- Position written → the book and every number-showing master have it; masters not showing stay untouched;
  `show: false` / `show: true` over a 3-master book (one with a different place); a book with no master behaves
  as today's inspector does; one undo restores all of it in one step.
- Reading: book place, default master's place, `outer` (3 tests).
- A saved book without `pageNumbering.position` loads and saves byte-identical (R4); a master with its own place
  keeps it after load.
- `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; existing pageNumbers / op / history tests unedited and green.
