# polka-frame-styles

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-frame-styles
Status: done

## Scope

P25c of Designer Spec `rd-prod-w3` §9 (Musts I3, I4, and I6's `framestyle-arrange` (3) behaviours with a place),
lane `design-panel`, after P25b (`polka-inspector-frame`) and P25a (`polka-frame-style-name`). UI ref: kit
`inspector` "A frame style, the list open", "The built-in styles on the page", "Save as a style". D8: no interface
size, no 125/150 % checks. D9: never raise missing Cyrillic.

- [x] `design/panel/StylesHost.tsx` (+ test): the kit's style list (`None`, the three built-in, the book's own by
      `frameStyleName`, `Save as a style…`); Mat, Line, Corners → `applyFrameStyle` / `editFrameStyle`, ranges
      0–10, 0–2, 0–12 mm clamped on leaving; each commit one named undo step.
- [x] `design/panel/SaveStyleHost.tsx` (+ test): kit `SaveStyleDialog` → `newFrameStyle` with the name; an empty
      name turns `Save style` off; a name in use shows the field's wrong state and the kit's line.
- [x] `design/panel/FramePanel.tsx`: hosts the styles part.
- [x] `e2e/polka-design-styles.spec.ts`: I3 (list open; built-in styles painted by the engine at mm × zoom), I4
      (dialog 400 × 181; the saved style listed under its name after a reload), I6 `framestyle-arrange` (3) with a
      place; rects within 0.5 px of the kit's still; paint checks for what is seen.
- **Browser check:** `?ui=polka&testLibrary`, open a spread, `Design`, pick a photo frame: pick `White mat` in the
  style list: the frame shows a white mat; `Save as a style…`, type a name, `Save style`: the list shows it.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, lint (complexity ≤ 15), unit tests green,
stryker ≥ 85 on own files; `e2e/polka-design-styles.spec.ts` covers I3, I4, I6 (styles) and passes;
`e2e/polka-design-inspector.spec.ts` still green; `pnpm test:e2e:changed:quiet` green; the PR body lists each Must
with its test.

## Hard nos

Only `design/panel/{StylesHost,SaveStyleHost,FramePanel}.tsx` (+ tests) and `e2e/polka-design-styles.spec.ts`. No
edit to `src/polka/kitDesign.ts`, `scripts/check-polka-tree.mjs`, `knip.json`, `stepWords.ts`, `rows.ts`,
`uikit/**`, `src/core/**`, `src/editor/**` (a needed line goes in the PR body).

## Done

Each Mat / Line / Corners commit passes a fresh `historyKey`: `editFrameStyle`'s own coalesce key would fold two
commits of one field into one step. A style edit changes the book's style, so every frame of it follows (the product
rule). The engine draws a frame's ground white under its rounded body and the test photo is white, so the corner
radius is checked by computed style at mm × the paper's scale; mat and line are checked by paint against the
grid-tinted page. Step words stay the product's (`Frame style`, `Edit frame style`, `New frame style`). Browser
check: the manual-qa CLI waits for the old editor shell; `e2e/polka-design-styles.spec.ts` drives it instead.
