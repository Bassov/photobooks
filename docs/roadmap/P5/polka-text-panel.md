# polka-text-panel

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-text-panel
Status: done

## Scope

P27d of Designer Spec `rd-prod-w3` §10 (Must X7 and the panel parts of X8: `live-captions` (7) behaviours), lane
`design-text`, after P27b, P22b, KD5 and P27a. UI ref: kit `text-frames` "Live part picked", "Body with live parts",
"Field: a part picked", "From photo, the list open". D8: no interface size, no 125/150 % checks. D9: book-page fonts
Inter, Lora; never raise missing Cyrillic.

- [x] `design/panel/slots/Text.tsx` → `design/text/TextPanel.tsx` (+ test): kit `TextSection` fed by the picked text
      frame: Title / Body / Caption → `setTextStyle`; align → `setTextAlign`; the field with parts as chips (one
      stay in it is one step); the part buttons insert at the caret (the page's while typed in, else the end);
      `From photo` → `setTextLive`, `setTextAnchor` as one undo step; off with the kit's reason when the spread has no
      photo frame; the hidden-line warning from the kit's `useHidden`.
- [x] `design/text/fromPhoto.ts` (+ test): the spread's photo frames in reading order, `Photo on page 7`,
      `Photo 2 on page 7`. An empty value drops with its separator; an empty anchor prints `—`, as today.
- [x] `e2e/polka-design-text-panel.spec.ts`: X7 (chips in the field, plain words on the page; `Spread` prints `7–8`,
      in the PDF too; rects within 0.5 px of the kit; paint checks), `live-captions` (7) behaviours with a place.
- **Browser check:** `?ui=polka&testLibrary`, open a spread with photos, `Design`, draw a text frame, type, pick
  it: Body → the words grow to the body face; `Caption` in Insert → a chip in the field, the photo's caption on the
  page; `From photo` lists `Photo on page N`; picking another row and Ctrl Z takes it back in one step.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, lint (complexity ≤ 15), unit tests green,
stryker ≥ 85 on own files; `e2e/polka-design-text-panel.spec.ts` covers X7 and passes; `e2e/polka-design-text.spec.ts`,
`polka-design-text-picks.spec.ts`, `polka-design-inspector.spec.ts` still green; `pnpm test:e2e:changed:quiet` green;
the PR body lists each Must with its test.

## Hard nos

Only Scope files. No edit to `design/text/{TypingField,TypingLayer,textModel,useTextTool,usePicks,useSizeWhileTyping}`,
`src/polka/kitDesign.ts`, `scripts/check-polka-tree.mjs`, `knip.json`, `frame/stepWords.ts`, `shortcuts/rows.ts`,
`design/photo/**`, `design/slots/Crop.tsx`, `src/core/**`, `uikit/**`, `e2e/kit-*`, `e2e/design-r*`,
`playwright.config.ts`, `docs/agent-loop.md`, `docs/research/**`.

## Done

The product's pager numbers spreads `2–3`, `6–7` (never `7–8`, the kit sample's): `Spread` is checked as `2–3` on
the page and in the PDF. Left for follow-ups: the `From photo` row's hover line (SelectLayer's state, P23a's file);
a live text on a spread with no photo frame (core `setTextLive` needs an anchor: a part puts nothing in there).
