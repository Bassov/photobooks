# rd-settings-change-folder

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-settings-change-folder
Status: done

## Scope

Redesign program stage `rd-settings`, item T3 (Owner 2026-12-05): `Change folder…` on Library in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-settings` (section 3 row "Change library folder… confirms first", rd-start 4.3) and the Designer spec `rd-settings` (§4.3, §5 ST05, §6 T3, §7 T3). Owner decisions D8, D9, D10. Uses rd-start S6 `ChangeFolderDialog`, `start/demo/library.ts` and `StartToasts`, and rd-frame R7 `ToastRegion` as they are; `pages/rd-settings.ts` is untouched (the screen stays not built until T10).

- [ ] `Change folder…` opens rd-start's `ChangeFolderDialog` with the folder's count and place; Cancel and Esc close it, the focus back on `Change folder…`
- [ ] `Choose a folder…` puts rd-start's `Albums` in the row (`Albums`, `Pictures / Albums`, `Books` 3) and brings rd-start's toast `Books are now kept in Albums` with `Switch back` (10 s, not while the pointer is on it); `Switch back` returns `Polka` with its 9 books and the toast goes
- [ ] Scenario ST05 Change folder: Library with the question open
- **Browser check:** `/uikit/next/#/full/site-settings?scenario=Change folder` at 1440 × 900: the question 400 wide on the scrim (`Your 9 books stay in Pictures / Polka`); `Choose a folder…` shows `Albums` and `3` in the rows and the toast at the bottom centre; `Switch back` brings `Polka` and `9` back
- **Done when:** `e2e/kit-next-settings-change-folder.spec.ts` green: ST05 (the question's box and words as rd-start's B10, `Albums` in the row, the toast, `Switch back`); sizes ≤ 0.5 px, colours exact, the toast's visibility checked once by paint; no pin of `kit-next-index.spec.ts` / `kit-next-pages.spec.ts` moves; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
