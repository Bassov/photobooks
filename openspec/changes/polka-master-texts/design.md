## Decisions

1. **The table's id.** Wave 3's `Typing` slot and the panel's `usePicks` read `view.spreadId`, which stays the opener's on a master's page. `masters/state/edit.ts` `tableSpreadId(viewId)` gives the open master's id, else the view's.
2. **Hosts take a master.** `pickedFrame(s)`, `movable`/`sayLocked`/`dragOf`, `sizable`, `textsOnSpread`/`textFrameOf` look up with the engine's `editableSpread` (index `PARENT_SPREAD_INDEX`, which snap, guide and size helpers take).
3. **Panel.** `panelOf` routes a master's id to `masters/edit/textPanel.ts` `masterPanelOf`: one picked text → kind `text`, header `Text` / `Master A, left page`; nothing → null. PanelHost then calls wave 3's `Text` and `Frame` slots unchanged.
4. **Text rules** (`masters/edit/textRules.ts`): Insert offers `Title`, `Spread`; a part makes the text live with no photo; `From photo` has no rows (kit placeholder). `TextPanel` reads them: a two-line hook.
5. **Live parts are the engine's** (D9, R8): `spreadParent.ts` `parentPages`, called by `resolveText`; `setTextLive` on a master. No polka `masterLive.ts`: the field's chips read the engine through `partValues`.

## Touch-set & Test Plan

- Files: `src/core/{spreadParent,text/resolveText,ops/frames}.ts`; `masters/state/edit.ts`, `masters/edit/{textPanel,textRules}.ts`; `design/{panelModel,panel/usePicked,panel/frameValues,move/useMove,size/useSize,text/textModel,text/TextPanel,slots/Typing}`; `e2e/polka-master-texts.spec.ts`.
- Reuse: `editableSpread`, `pageLabel`, kit `TextSection` `parts`.
- Tests: unit for each new function and the engine rules; e2e E6, E7, E9 text part, live parts, click size, `From photo`, E10.
