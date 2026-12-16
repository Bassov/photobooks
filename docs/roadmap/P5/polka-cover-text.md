# polka-cover-text

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-cover-text
Status: done

## Scope

P34b of Designer Spec `rd-prod-w5` §5 (UI ref `uikit#/feature/cover-editor`; D8: no interface size, no 125/150 %
checks; D9: no Cyrillic gap raised). After P34a `polka-cover` (#1251).

- [x] New `src/polka/cover/useCoverText.ts` (the brief's `src/polka/editor/cover/` does not exist): the kit's four
      states of a text place (rest, under the pointer, typing, empty); typing → `setCoverText`, one undo step per
      place from the first key to leaving it; Esc returns the words. Unit test beside it.
- [x] New `src/polka/cover/SpineHost.tsx` (the kit's `SpineField`); `CoverScreen.tsx` wires the back text, the spine
      text and the front title to the hook (`coverModel.ts` / `CoverFaceHost.tsx` only where needed).
- [x] Tab order: back text, spine text, front title, the photo, the bar (the photo takes focus from P34d).
- X4's Back cover cell needs one `src/polka/plan/PlanHost.tsx` line (`back={<CoverFaceHost face="back" … />}`),
  off limits here: held back and named in the PR; `CoverFaceHost` takes `face` for it.
- **Browser check:** `?ui=polka&testLibrary`, whole book → Cover cell: click the title, type, leave; Ctrl Z returns
  the old title in one step; Esc while typing the back text returns its words.

Lane: own the files above + `e2e/polka-cover-text.spec.ts`. `src/polka/editor/frame/stepWords.ts` call only (one
line if a cover-text op has no word). Off limits: `design/**`, `slots/Design.tsx`, `state/**` (call only),
`EditorScreen.tsx`, `frame/Bar.tsx`, `frame/barModel.ts`, `kitDesign.ts`, `scripts/check-polka-tree.mjs`,
`.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`, `spread/**`, `kitBook.ts`, `slots/Making.tsx`,
`making/**`, `tray/**`, `plan/**`, `missing/**`, `src/polka/finish/**`, `settings/**`, `kitSettings.ts`,
`src/shelf/**`, `vite.config.ts`, `uikit/**`; `src/core/**`, `src/editor/**` call only; door lines only in
`src/polka/kitCover.ts`.

## Done when

`e2e/polka-cover-text.spec.ts` green against `/uikit/#/full/cover-editor?scenario=<name>&still=1` (rects and type
within 0.5 px): X1 "Text under the pointer", "Title typed", "Back text typed", "Empty text places", "Spine typed":
rects, the typing box, the focus ring on the text's own box (paint check); X2 Tab order back text, spine text,
front title, the photo, the bar; X3 each place is one undo step named by `frame/stepWords.ts`; X4 "Whole book: back
cover" (paint check). Unit test of `useCoverText`. `pnpm typecheck`, `pnpm deps`, `pnpm knip`,
`pnpm check:polka-tree` green.
