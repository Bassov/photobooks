## Decisions

1. State: `Cover.photoState?: "none" | "missing"`; `Cover.photo` is kept (C7/C8 need it under _Type only_). `coverAt(start)` builds a scenario's cover from optional `design` / `colour` / `photoState`, spread into the start, so `CoverDemo`'s start types stay C19's. `CoverDemo.tsx` gets two lines: the start's cover via `coverAt`, and `keep` carrying `photoState` across a pick (D10.11).
2. `CoverFace` draws the bare place from `photoState`; props `words` (Cover screen only) and `mark` (default on, the bar's designs off). The ground and edge reuse rd-book's empty-frame values already in `book/SpreadPaper/SpreadPaper.css` (no new token); the mark is `Icon` `tri`.
3. `coverNote(cover)` in `cover/demo/coverNote.ts` (rd-cover-3 3.1, photo rows; C20 adds the font row first). `FlatplanCell` of kind `cover` reads `CoverContext` and feeds the note into its `warning` / `count` places; `Flatplan.tsx` untouched.

## Touch-set & Test Plan

| Path                                                               | Why                         |
| ------------------------------------------------------------------ | --------------------------- |
| `uikit/next/src/cover/demo/cover.ts`                               | state, `coverAt`, A's title |
| `uikit/next/src/cover/demo/coverNote.ts`                           | the note                    |
| `uikit/next/src/cover/CoverFace/CoverFace.tsx`                     | bare place                  |
| `uikit/next/src/cover/CoverFace/CoverFace.css`                     | bare rules                  |
| `uikit/next/src/cover/CoverSet/CoverSet.tsx`                       | words on                    |
| `uikit/next/src/cover/CoverBar/CoverBar.tsx`                       | mark off                    |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.tsx`                | the cell's note             |
| `uikit/next/src/cover/demo/CoverDemo.tsx`                          | start, keep                 |
| `uikit/next/src/cover/scenarios/cover-editor/03-cover-no-photo.ts` | CV03, CV09–CV12, CV18       |
| `e2e/kit-next-cover-no-photo.spec.ts`                              | C4 checks                   |

- Tests: e2e (no kit unit lane). Empty: bare fronts per design, words' and mark's places; happy: C1–C3 specs green; interact: a design picked on a bare cover stays bare on the screen, in the bar and in the cell; one paint check. Skill `ui-review` before push.
