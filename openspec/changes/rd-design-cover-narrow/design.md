## Decisions

1. Cover and endpapers in Design: rd-cover's screens rebuilt from its exported parts (`cover/**` is read-only), in Arrange's frame (no slot, full tray) under a top bar on Design. Design's pager runs Cover … Back endpaper, keeping each spread's frames.
2. `EditorFrame` is not this lane's: `I` closes the slot from a `display: contents` wrapper (`[data-insp-off] .pk-frame-insp { display: none }`); its window-level handler skips fields, dialogs and typed text. The wrapper also puts window scenarios on `.pk-frame-stage` / `.pk-frame-win`. The sticky header and scrolling body already exist; IN13 locks them in.
3. Shortcuts: 4.12's missing rows; Lock is the kit's `Ctrl L`.
4. UI: existing kit tokens and primitives only, none new; e2e covers empty (cover), happy (spread) and scroll / key states; `ui-review` before push.

## Touch-set & Test Plan

| File                                                                     | Why            |
| ------------------------------------------------------------------------ | -------------- |
| `uikit/next/src/design/demo/DesignDemo.tsx`                              | screens, pager |
| `uikit/next/src/design/demo/InspectorDemo.tsx`                           | window, `I`    |
| `uikit/next/src/design/demo/DesignCover.tsx`                             | cover screens  |
| `uikit/next/src/design/demo/DesignWindow.tsx`                            | `I`, window    |
| `uikit/next/src/design/demo/DesignWindow.css`                            | slot closed    |
| `uikit/next/src/design/demo/state.ts`                                    | start fields   |
| `uikit/next/src/frame/ShortcutsSheet/shortcuts.ts`                       | rows           |
| `uikit/next/src/pages/rd-design.ts`                                      | page           |
| `uikit/next/src/design/scenarios/design-cover-narrow/01-cover-narrow.ts` | DV01–DV05      |
| `uikit/next/src/design/scenarios/inspector/12-hidden-short.ts`           | IN12, IN13     |
| `e2e/kit-next-design-cover-narrow.spec.ts`                               | new            |
| `e2e/kit-next-frame-shortcuts.spec.ts`                                   | pins           |
| `e2e/kit-next-book-keys.spec.ts`                                         | 35 rows        |
| `e2e/kit-next-index.spec.ts`                                             | counts         |
| `e2e/kit-next-pages.spec.ts`                                             | counts         |
| `docs/roadmap/P5/rd-design-cover-narrow.md`                              | scope          |

Tests: e2e only (kit demo); paint once on the Cover.
