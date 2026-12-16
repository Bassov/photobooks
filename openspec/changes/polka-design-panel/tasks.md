## Implementation

- [ ] 1. `panelModel.ts` (+ test): `inspectorView` → panel kind and the kit's header words.
- [ ] 2. The six stand-ins `design/panel/slots/*.tsx`.
- [ ] 3. `PanelHost.tsx` + `PanelHost.css` (+ test): the kit's Inspector markup, slots per kind, `I` held for the session.
- [ ] 4. `DesignHost.tsx`: portal `PanelHost` into the Inspector aside; props `panelRest`, `headerOf`.
- [ ] 5. `e2e/polka-design-panel.spec.ts`: S1–S9 (S7 at 1024, 880 wide).

## Manual test scenarios

1. `?ui=polka&testLibrary`, open a spread, `Design`: the panel reads `Spread` and the pages; pick a frame: its header.
2. Press `I`: the panel goes and the table widens; `I` again: it is back; `I` in a field does nothing.
3. Window 880 wide: the panel 300, the spread fitted, no sideways scroll.
