## Decisions

1. Pure state in `demo/styles.ts` (built-ins from `limits.ts`, the sample's own style, proposed name, name in use, save); `InspectorDemo`'s start takes `styles` (frames' styles, list or dialog open).
2. `StyledFrame` wraps rd-book `Slot`: mm in `cqw` of the paper, so 1 mm is 1.886 px at Fit.
3. `DesignSurface` (#816) draws every frame as `Slot` and is not edited: the demo hands it a styled frame as an empty text frame (hit box, outline, handles stay) and portals `StyledFrame` into the paper. The PR names the one `DesignSurface` line that removes this.
4. `SaveStyleDialog` composes React Aria's modal with `ui/Dialog`'s classes: `ui/Dialog` cannot turn its button off and has no 28 field.
5. Tokens: no new ones; `--ink`, `--surface`, `--r-float`, `--shadow-dialog` via the kit's primitives; mat `#ffffff` and line `#1c1b1a` are the book's paint (product numbers), not chrome.

## Touch-set & Test Plan

| File                                                             |
| ---------------------------------------------------------------- |
| `uikit/next/src/design/Inspector/FrameSection.tsx`               |
| `uikit/next/src/design/Inspector/Inspector.css`                  |
| `uikit/next/src/design/StyledFrame/StyledFrame.tsx`              |
| `uikit/next/src/design/StyledFrame/StyledFrame.css`              |
| `uikit/next/src/design/SaveStyleDialog/SaveStyleDialog.tsx`      |
| `uikit/next/src/design/SaveStyleDialog/SaveStyleDialog.css`      |
| `uikit/next/src/design/demo/limits.ts`                           |
| `uikit/next/src/design/demo/styles.ts`                           |
| `uikit/next/src/design/demo/InspectorDemo.tsx`                   |
| `uikit/next/src/design/scenarios/inspector/07-frame-style.ts`    |
| `uikit/next/src/design/scenarios/inspector/08-styles-on-page.ts` |
| `uikit/next/src/design/scenarios/inspector/09-save-style.ts`     |
| `e2e/kit-next-design-styles.spec.ts`                             |

- Reuse: `Select`, `ListBox*`, `NumberField`, `TextField`, `Button`, `Dialog.css`, rd-book `Slot`.
- Tests: e2e only (kit): §6 D11 lines, IN07–IN09 ≤ 0.5 px, mat and line by paint; `kit-next-design-inspector-*` unchanged.
