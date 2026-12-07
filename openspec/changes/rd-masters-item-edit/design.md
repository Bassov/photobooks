## Decisions

1. A master holds its texts as `DesignFrame`s (`Master.texts`: A's two heads, the `Title` part at the Studio's `yT`, box 79.64 × 8.61 mm; B's `Chapter title`; a new master none), kept in `EditDemo`'s book so the row's `MasterPaper` follows each keystroke. `MasterSurface` hands them to `DesignSurface` as frames: line, `Handles`, caret are rd-design's.
2. On a master `Caption` is the running head's type and `Title` the chapter title's (CSS scoped to the masters tree; existing tokens `--font-ui`, `--font-book`, `--ink-2`; no new token). D10.11.
3. `TextSection` `parts?`: Insert offers those; `From photo` only when one reads a photo.
4. `Spread` reads the first spread taking the master (`1–2` with none). Scenario zoom: the camera's `zoomBy` about the point that puts the head at the Spec's place. `#` chips stay an inert overlay.

## Touch-set & Test Plan

| Path                                                              | Why                                      |
| ----------------------------------------------------------------- | ---------------------------------------- |
| `uikit/next/src/masters/demo/masters.ts`                          | texts model                              |
| `uikit/next/src/masters/demo/EditDemo.tsx`                        | lifted texts, item start                 |
| `uikit/next/src/masters/MasterSurface/MasterSurface.tsx`          | frames, selection, typing, drawing, zoom |
| `uikit/next/src/masters/MasterSurface/MasterBar.tsx`              | controlled tool                          |
| `uikit/next/src/masters/MasterPaper/MasterPaper.tsx`              | row picture from texts                   |
| `uikit/next/src/masters/MasterPaper/MasterPaper.css`              | master type                              |
| `uikit/next/src/masters/MasterSurface/MasterSurface.css`          | chips only                               |
| `uikit/next/src/masters/MasterInspector/MasterTextPanel.tsx`      | Text + Frame panel                       |
| `uikit/next/src/design/Inspector/TextSection.tsx`                 | `parts`                                  |
| `uikit/next/src/masters/scenarios/parent-spreads/04-item-edit.ts` | ME04, ME06–ME08, ME10                    |
| `uikit/next/src/pages/rd-masters.ts`                              | ME10 name                                |
| `e2e/kit-next-masters-item-edit.spec.ts`                          | M11 checks                               |

Tests: e2e empty, happy, interact (±0.5 px; handles and chips by paint); `ui-review` before push.
