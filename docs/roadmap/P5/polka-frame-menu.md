# polka-frame-menu

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-frame-menu
Status: done

## Scope

P26 of Designer Spec `rd-prod-w3` §9 (Musts M1–M6), lane `design`, after P23c, P13 and P28b. UI ref: kit
`frame-context-menu` (10 scenarios). D8: no interface size, no 125/150 % checks. D9: never raise missing Cyrillic.

- [x] `design/slots/Menu.tsx` → `design/menu/MenuHost.tsx` (+ test): kit `FrameMenu` at the pointer on a right
      click (the frame picked first when it is not), by `Shift F10` and the menu key at the picked frames' lower left
      corner, kept 8 px inside the window; one menu for one and several frames, `Delete` in both.
- [x] `design/menu/menuState.ts` (+ test): kind (`photo`, `empty`, `text`, `locked`, `several`) and state (`count`,
      `locked`, `copied` from `frameClipboardMirror`, `atFront` / `atBack` from `layerOf`, `fitted`) from the
      picked frames.
- [x] `design/menu/commands.ts` (+ test): `replace` / `place` → `state/replace`; `remove` → `unplace`; `fit` →
      `setFit` either way (the row reads `Fit photo to frame` or `Fill frame`); `crop` → P28b's `cropIn`; `edit` →
      P27b's typing; the clipboard, order, lock and delete of P23c's keys. Paste keeps the product's rule;
      `Copied` and an empty pasted photo are said in the status line.
- [x] `src/polka/kitDesign.ts` (+ test, `DESIGN_MODULES`): `FrameMenu/FrameMenu`, `FrameMenu/rows`.
- [x] `src/polka/shortcuts/rows.ts`: the rows whose keys now live in the new tree leave `NO_KEY` (one line each),
      each pressed in `rows.test.tsx`.
- [x] `e2e/polka-design-menu.spec.ts`: M1 the five kinds (rows, keys, off rows, rect against the kit), M2 "From the
      keyboard", M3 "Copied", "Pasted on the same spread" (5 mm down-right, on top, picked, unlocked), M4 "Frame
      deleted", "Three frames deleted" (toast and `Undo`), M5 a paste into another book without the file (an empty
      frame and the sentence), M6 `frame-context-menu` (7) and `frame-copy-paste` (8) behaviours with a place.
- **Browser check:** `?ui=polka&testLibrary`, open a spread, `Design`, right click a photo frame: the menu at the
  pointer with `Replace photo…` … `Delete frame`; `Fit photo to frame` fits it and the row then reads `Fill frame`;
  `Shift F10` opens it at the frame's corner; `Copy`, then the menu's `Paste` puts a copy 5 mm down-right, picked.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, lint (complexity ≤ 15 for new functions),
unit tests green, stryker ≥ 85 on own files; `e2e/polka-design-menu.spec.ts` covers M1–M6 and passes;
`e2e/polka-design-select.spec.ts`, `polka-design-copy-draw.spec.ts`, `polka-design-photo-panel.spec.ts` still green;
`pnpm test:e2e:changed:quiet` green; the PR body lists each Must with its test.

## Hard nos

Only the files above. No edit to `design/{DesignHost,DesignBar,PanelHost}.tsx`, `design/photo/**`,
`design/slots/Crop.tsx`, `design/slots/Guides.tsx`, `design/guides/**`, `design/panel/**`, `design/text/**`,
`src/polka/editor/frame/stepWords.ts`, `src/editor/**`, `src/core/**`, `uikit/**`, `e2e/kit-*`, `e2e/design-r*`,
`e2e/direct-crop-pinned.spec.ts`, `playwright.config.ts`, `docs/agent-loop.md`, `docs/research/**`.
