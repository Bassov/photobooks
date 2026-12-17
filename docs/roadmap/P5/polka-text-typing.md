# polka-text-typing

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-text-typing
Status: done

## Scope

P27b of Designer Spec `rd-prod-w3` §1–§4 (R4, R5, R6), §10 (Musts X1–X3). UI ref: kit `text-frames` "Typing",
"New text frame", "A click of the Text tool", "Empty, at rest", "At rest", "Under the pointer", "Selected". D8: no
interface size, no 125/150 % checks. D9: never raise missing Cyrillic; a Cyrillic word paints in `Inter Variable`.
Picks and sizing while typing are P27c, the Text panel P27d.

- [x] `src/polka/editor/design/slots/Typing.tsx`: the stand-in becomes typing: the Text tool, Enter, the ways out,
      the unseen field and the kit's marks over the engine's words.
- [x] `src/polka/editor/design/text/TypingField.tsx` (+ test): an unseen `<textarea>` whose value is the frame's
      text with one character per live part (kit `partChar`); `selectionStart` / `selectionEnd` → `state/typing`'s
      `at`, `from`; each input lands by `editText` under one coalesce key from the first key to leaving (one step,
      R5); Ctrl Z inside it is the browser's.
- [x] `src/polka/editor/design/text/TypingLayer.tsx` (+ test): kit `TextMarks` measuring the engine's text element
      of each text frame (the caret, the hidden-line count), kit `TextOver` on a frame with lines left out.
- [x] `src/polka/editor/design/text/textModel.ts` (+ test): template ↔ part characters (`{date}` Date, `{title}`
      Title, `{caption}` Caption, `{camera}` Camera, `{spread}` Spread).
- [x] `src/polka/editor/design/text/useTextTool.ts` (+ test): a drag of the Text tool → `addTextFrame` of that box,
      a click → 60 × 14 mm at the point; typing starts at once; the bar then shows Select. Enter or a double click on
      a text frame starts typing (caret by the kit's `caretAt`); a click on the frame typed in places the caret; a
      locked text frame takes no caret. Leaving: Esc, a press outside, focus into the panel; an empty new frame
      stays, selected.
- [x] Proposal: the frame keeps its size, lines that do not fit are hidden by the kit's `hidden` rule (old
      `fitHeightMm` not sent), confirmed against hand-off rd-design-2.
- [x] `e2e/polka-design-text.spec.ts`: X1 (the seven stills within 0.5 px of the kit), X2 (book face, Cyrillic,
      caret at the engine's glyph edge at Fit and zoomed in), X3 (one stay one step; Ctrl Z in and out of the field).
- **Browser check:** `?ui=polka&testLibrary`, open a spread, click `Design`; `T`, click the paper: a 60 × 14 mm
  frame with the caret, type words: the page shows them; Esc: the frame stays selected; Ctrl Z takes the words back
  in one step; double click the words: the caret stands where clicked.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, lint (complexity ≤ 15 for new functions),
unit tests green, stryker ≥ 85 on own files; `e2e/polka-design-text.spec.ts` covers X1–X3 and passes;
`e2e/polka-design-select.spec.ts`, `polka-design-surface.spec.ts` still green; `pnpm test:e2e:changed:quiet` green;
the PR body lists each Must with its test, the proposal's decision, and any line left for P23b / shortcuts / door.

## Hard nos

Off limits: `design/select/{usePress.ts,SelectLayer.tsx}` (P23b), `src/polka/shortcuts/rows.ts`,
`src/polka/kitDesign.ts` (+ test), `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`,
`src/polka/README.md`, `design/{DesignHost.tsx,PanelHost.tsx,panelModel.ts}`, `design/panel/**`, `design/grid/**`,
other `design/slots/*`, `design/{size,turn,move}/**`, `src/core/**`, `src/editor/**`, `frame/barModel.ts`,
`src/polka/editor/{tray,plan,spread,layouts,making,missing,paper,masters}/**`,
`src/polka/{start,cover,finish,settings,preview}/**`, `src/shelf/**`, `src/site/**`, `uikit/**`,
`vite.config.ts`, `quality/**`.

## Done note

Typing is native listeners on the Design table plus an unseen textarea (one coalesce key per stay) and kit
`TextMarks` / `TextOver` over the engine's words; the frame keeps its size (kit hidden-line rule, no
`fitHeightMm`). `usePress.ts`, `SelectLayer.tsx`, DesignHost and `rows.ts` untouched; their lines are in the PR
body. `slots.test.ts` lost its Typing stand-in row. Stryker 91.7 % on own files.
