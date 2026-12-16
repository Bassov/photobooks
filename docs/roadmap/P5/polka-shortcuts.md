# polka-shortcuts

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-shortcuts
Status: done

## Scope

P20 of `rd-prod-w2` (§12 P20, Musts H1–H3; §2 table row "…" `Shortcuts`, §4 `slots/Shortcuts.tsx`). UI ref rd-frame
4.6 ("Shortcuts"), the kit's `ShortcutsSheet`, `shortcuts.ts` and `capsFor`. The sheet shows only the kit rows whose
key the product has today in the new tree (a row without one leaves; a group left empty leaves with its heading; no
key is added). `?` opens it where the kit says (the editor; Start opens it from "…" only).

- [ ] `src/polka/editor/slots/Shortcuts.tsx`: the kit's `ShortcutsSheet` over the frame with the kept rows, `?` opens
      it, Esc and × close it and give the focus back.
- [ ] `src/polka/shortcuts/rows.ts` (new, + test): per kit row whether the product has the key; a unit test presses
      every shown key in the new tree and fails on one that does nothing.
- [ ] `src/polka/editor/frame/barModel.ts`: the "…" `Shortcuts` row on; `src/polka/start/StartFrame.tsx`: the row on
      in Start.
- [ ] Door: `frame/ShortcutsSheet/*` through `kitFrame.ts` (`FRAME_MODULES` line + door test); the kit's sheet
      already takes `rows`, so no `uikit/` edit.
- **Browser check:** `e2e/polka-shortcuts.spec.ts` at 1440 × 900: H1 (the sheet's rect, type and groups equal the
  kit's for the kept rows within 0.5 px; paint check that the sheet is visible), H2 (Esc and × close, the focus back
  on "…"; in the editor and in Start), H3 (`platform=mac` shows the kit's `capsFor` signs).
