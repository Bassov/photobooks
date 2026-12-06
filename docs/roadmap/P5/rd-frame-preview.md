# rd-frame-preview

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-frame-preview
Status: done

## Scope

Redesign program stage `rd-frame`, item R9 (Owner 2026-12-05): the Preview layer in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-frame` 4.9 and the Designer spec `rd-frame` (§1 Preview's layer, §3 row Preview, §4.9, §5 A16, §6 R9, §7 R9). Owner decisions D8 (no interface size), D9 and D10.

- [x] `uikit/next/src/frame/Preview/`: `Preview` (the layer over the whole frame: Studio `.pvw`, `.pvw-top`, `.pvw-title`, `.pvw-hint`; strip 60 tall, padding 0 16, gap 12; title 600 15 with an ellipsis; the word `Preview` 12 `--ink-2`; `Open the book` (`form="main"`, arrow) and `Back to editing` (`form="command"`, ×) at the right; fade `--t-move`), the `book` slot item R10 fills (until then `EmptyState` "Not built yet" / "Stage rd-shelf of the redesign brings the book." and `Open the book` off)
- [x] `PreviewHost`: the frame under the layer `inert`; Esc and `Back to editing` close it; focus returns to the Preview button; a disabled Preview (the book being made) opens nothing; `usePreviewDoor()` is the hook TopBar's button and the "…" menu's row call (their one-line mount is a follow-up in the TopBar lane)
- [x] Mounted from `frame/demo/FrameDemo.tsx`; scenario A16 `Preview` (`frame/scenarios/editor-chrome-toolbar/16-preview.tsx`)
- [x] `e2e/kit-next-frame-preview.spec.ts`
- **Browser check:** `/uikit/next/#/full/editor-chrome-toolbar?scenario=Preview` at 1440 × 900: the layer over the frame, the strip, the empty slot; Esc closes it and the bar's Preview button has focus; `?scenario=Whole book`: Preview opens it, `Back to editing` closes it; `?scenario=Making the book`: Preview is off until the book is made
- **Done when:** `e2e/kit-next-frame-preview.spec.ts` green on `#/full/editor-chrome-toolbar?scenario=…` at 1440 × 900 for every §6 R9 check: the layer covers the frame (same box, on top at the bar, table, tray and corners; checked by paint once), `inert` on the frame, strip numbers, Esc, focus returns, off while making; sizes ≤ 0.5 px, colours exact; existing `e2e/kit-next-*.spec.ts` green (the shell spec's scenario-list pin gains `Preview`); `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
