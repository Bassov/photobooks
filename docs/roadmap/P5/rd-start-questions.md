# rd-start-questions

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-start-questions
Status: done

## Scope

Redesign program stage `rd-start`, item S6 (Owner 2026-12-05): the two questions on Start (remove a book, change the library folder), the tile leaving and the folder change with its toast; kit only, new tree `uikit/next/` only. Design: the Designer spec `rd-start` (2 tree, 3 rows `RemoveBookDialog`, `ChangeFolderDialog`, `BookTile`, 4.2 "Remove" and "The folder's name", 5 B04, B10, B11, B14, 6 S6, 7 S6), the rd-foundation spec 3 (`Dialog`: no field, so focus on Cancel; `Toast`, `ToastRegion`), the Studio hand-off `rd-start` 4.1 and 4.3 (mock-ups `01c`, `01e`). Owner decisions D8 (no interface size), D9, D10 (D10.5, D10.11).

- [x] `uikit/next/src/start/RemoveBookDialog/`: `ui/Dialog` `tone="loss"`, `role="alertdialog"`, `Remove “<title>”?` / `The book leaves your library folder. The photographs stay where they are.` / `Cancel`, `Remove book`; focus on Cancel; Esc and Cancel return the focus to the tile's "…"
- [x] Removing: the tile fades out in `--t-state`, the others close up in `--t-move` `--ease-out` by transform (reduced motion: at once); toast `“<title>” removed` (4 s); the focus goes to the cover that took the place, else the last cover, else the yellow button; the last book removed shows "Library chosen" (A02)
- [x] `uikit/next/src/start/ChangeFolderDialog/`: `ui/Dialog` `tone="plain"`, `Change the library folder?` / the 4.2 text (`Your book stays in <path>` for one book) / `Cancel`, `Choose a folder…`; the yellow button changes to `Albums` (`Ruby`, `October`, `The garden year`) with the toast `Books are now kept in Albums` `Switch back` (10 s, the clock stops under the pointer or the focus); `Switch back` returns to `Polka` and its nine books
- [x] Scenarios `start/scenarios/recents-home/04-remove.tsx` B04 `Remove`, `10-change-folder.tsx` B10 `Change folder`, `11-folder-changed.tsx` B11 `Folder changed`, `14-one-book.tsx` B14 as 5 asks
- [x] `e2e/kit-next-start-questions.spec.ts`; the `recents-home` scenario list / count pin in `e2e/kit-next-start-books.spec.ts` if it moves
- **Browser check:** `/uikit/next/#/full/recents-home?scenario=Remove` and `?scenario=Change%20folder` at 1440 × 900: the dialog centred on the scrim, focus on Cancel; `Remove book` takes `Tyrol, March` away and the others close up; `Choose a folder…` shows `Albums` and the toast with `Switch back`
- **Done when:** `e2e/kit-next-start-questions.spec.ts` green (both dialogs' boxes 400 × 160.38 and 400 × 179.94, words, button forms and order, ≤ 0.5 px; focus on Cancel; Esc; `alertdialog` for Remove; the tile leaves and the rest move over 240 ms, sampled ≥ 3 frames; the toast's words; where the focus lands; the last book → A02's screen; Change → `Albums`, the toast, `Switch back`, the toast gone after 10 s and not while hovered; each open dialog and the toast checked by paint); existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
