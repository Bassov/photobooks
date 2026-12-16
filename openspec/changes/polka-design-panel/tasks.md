## Implementation

- [x] 1. `panelModel.ts` (+ test): `inspectorView` → panel kind and the kit's header words. (`panelModel.test.ts`, 181f5513)
- [x] 2. The six stand-ins `design/panel/slots/*.tsx`. (`panel/slots/slots.test.ts`)
- [x] 3. `PanelHost.tsx` + `PanelHost.css` (+ test): the kit's Inspector markup, slots per kind, `I` held for the session. (`PanelHost.test.tsx`)
- [x] 4. `DesignHost.tsx`: portal `PanelHost` into the Inspector aside; props `panelRest`, `headerOf`. (`slots/Design.test.tsx`)
- [x] 5. `e2e/polka-design-panel.spec.ts`: S1–S9 (S7 at 1024, 880 wide). (13 tests pass locally)

## Manual test scenarios

1. `?ui=polka&testLibrary`, open a spread, `Design`: the panel reads `Spread` and the pages; pick a frame: its header.
2. Press `I`: the panel goes and the table widens; `I` again: it is back; `I` in a field does nothing.
3. Window 880 wide: the panel 300, the spread fitted, no sideways scroll.

manual-qa: problem — harness blocked at welcome (the header intercepts the start click); scenarios 1–3 are covered
by `e2e/polka-design-panel.spec.ts` S4/S1 (1), S5 (2), S7 "880 wide" (3), all green locally. ui-review: pass.
