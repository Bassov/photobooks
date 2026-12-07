## Decisions

1. `MasterBar` composes the master's Design bar from `SpreadBar`'s `ui/` parts (`SpreadBar` hard-codes its tools; `frame/` is another lane's). Frame is a `ToggleButton` with `aria-disabled` (keeps Tab stop, hover, tooltip), icon at 28 %; the group ignores picking it. No tool-key handler on a master, so `F` does nothing.
2. `TagDemo`'s `onNew` opens the new master through `onEdit(…, made)` when a host gives one; `EditDemo` keeps `made` until the pager moves.
3. `picked`: the Name field focuses and selects; `MasterSurface` leaves the keyboard to it. An input's selection paints only the text box, so the whole name picked gets an overlay box (ink 16 %, 3 px above and under); a partial pick keeps `::selection`.
4. Esc in the field restores and blurs; the next Esc leaves.

Tokens: `--ink` (ink 16 % / 28 % are the Studio's alpha constants, as rgba in `MasterInspector.css` beside the existing ones), the `.pk-tool` primitive, `Tooltip`. Skill `ui-review` runs before push.

## Touch-set & Test Plan

| Path                                                              | Why                |
| ----------------------------------------------------------------- | ------------------ |
| `uikit/next/src/masters/MasterSurface/MasterBar.tsx`              | bar, Frame off     |
| `uikit/next/src/masters/MasterSurface/MasterBar.css`              | off look           |
| `uikit/next/src/masters/MasterSurface/MasterSurface.tsx`          | `MasterBar`, focus |
| `uikit/next/src/masters/MasterInspector/MasterInspector.tsx`      | `picked`, Esc      |
| `uikit/next/src/masters/MasterInspector/MasterInspector.css`      | picked text        |
| `uikit/next/src/masters/demo/EditDemo.tsx`                        | `made`, `frameTip` |
| `uikit/next/src/masters/demo/TagDemo.tsx`                         | `onNew` opens      |
| `uikit/next/src/masters/scenarios/parent-spreads/03-tools-new.ts` | ME03, ME05         |
| `e2e/kit-next-masters-tools-new.spec.ts`                          | M10 check line     |

Tests: e2e only (kit demo): ME03, ME05 (geometry + paint), the whole-book `New master` flow.
