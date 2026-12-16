## Decisions

1. The panel is composed in the product: `kitDesign.ts` cannot open the kit `Inspector` here (its list entry and a
   strict-tsc kit fix are off limits). `PanelHost` draws the kit's `.pk-insp` markup with kit `Icon` + `NumRange`;
   `PanelHost.css` copies the kit's rules unchanged (tokens `--ink`, `--ink-2`, `--font-ui`, `--font-mono` of
   `docs/design.md`). Swapping in the kit part later changes no pixel.
2. `DesignHost` portals `PanelHost` into `EditorFrame`'s Inspector aside. With `I` off nothing is portalled and
   `.pk-frame-insp:empty` is hidden, so the table takes the room.
3. `I`: a session flag in memory (not persisted), registered with `registerKeymap` + `EDITOR_SHORTCUT`; ignored
   while typing.
4. `panelModel.ts` (pure): `inspectorView` → panel kind and the kit demo's header words.
5. Stand-ins draw nothing: each panel shows its header only until its item fills the body. `ui-review` runs on
   the panel.

## Touch-set & Test Plan

| Path                                                |
| --------------------------------------------------- |
| `src/polka/editor/design/PanelHost.tsx`             |
| `src/polka/editor/design/PanelHost.css`             |
| `src/polka/editor/design/PanelHost.test.tsx`        |
| `src/polka/editor/design/panelModel.ts`             |
| `src/polka/editor/design/panelModel.test.ts`        |
| `src/polka/editor/design/panel/slots/Frame.tsx`     |
| `src/polka/editor/design/panel/slots/Caption.tsx`   |
| `src/polka/editor/design/panel/slots/Several.tsx`   |
| `src/polka/editor/design/panel/slots/Text.tsx`      |
| `src/polka/editor/design/panel/slots/Spread.tsx`    |
| `src/polka/editor/design/panel/slots/Photo.tsx`     |
| `src/polka/editor/design/panel/slots/slots.test.ts` |
| `src/polka/editor/design/DesignHost.tsx`            |
| `src/polka/editor/slots/Design.test.tsx`            |
| `e2e/polka-design-panel.spec.ts`                    |

- Unit: each header rule; `I` toggles, skipped in a field, while typing, with a modifier; held across remounts.
- e2e: S1–S9 at 1440 × 900, S7 at 1024 and 880; rects vs kit stills; paint by `elementsFromPoint`.
