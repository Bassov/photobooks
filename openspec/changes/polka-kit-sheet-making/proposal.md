## Proposal

Roadmap: `docs/roadmap/P5/polka-kit-sheet-making.md` (scope / Done when / Browser SoT). Spec: `rd-prod-w2` §2 R1, §3 K6
row; `rd-prod-w2-2` §3.1–§3.3, §7 KS5 row (folded in).

### Scope out

- KS2 / KS6: `demo/useSheet.ts` behaviour, `pageLayouts.ts`, single-sheet scenarios; no kit e2e edited.
- Door lines in `src/polka/kitBook.ts`: T1 holds it to `BOOK_MODULES` in `check-polka-tree.mjs` (off limits, #1177);
  the lines go in the PR body for KH0.

### Delta / Risk

- Without `page` / `saveOff` the markup and pixels equal today's (snapshot test; the kit's sheet and making e2e
  unedited). Happy: tiles, pressed tile, own line; empty: My templates' words; interact: `saveOff` press does nothing.
