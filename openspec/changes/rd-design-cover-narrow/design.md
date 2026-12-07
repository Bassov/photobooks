## Decisions

1. The Cover and the endpapers in Design are rd-cover's screens rebuilt from its exported parts (`CoverSet`, `CoverBar`, `EndpaperSheet`, `EndpaperBar`, the cover `Tray`) in `design/demo/DesignCover.tsx`: `cover/**` is read-only and its frames are not exported. The frame is Arrange's (no inspector slot, full tray); the top bar keeps `mode="design"`, so the switch reads Design.
2. Design's pager arrows run Cover, Front endpaper, 1–2 … last, Back endpaper (rd-cover 4.5); a spread's frames are kept when it is left.
3. `EditorFrame` always renders the slot in Design and is not this lane's, so `I` closes it from a wrapper (`DesignWindow`, `display: contents`, `[data-insp-off] .pk-frame-insp { display: none }`). The same wrapper puts a window scenario on rd-frame's stage (`.pk-frame-stage` / `.pk-frame-win`).
4. The scroll and sticky header already exist (`Inspector.tsx` header + `.pk-insp-body` scrolling); IN13 only locks them in.
5. Shortcuts: the 4.12 rows that were missing (Enter, Esc, Shift F10, Shift [ ]) and Lock as the kit's `Ctrl L`.

## Touch-set & Test Plan

| File                                                                     | Why                          |
| ------------------------------------------------------------------------ | ---------------------------- |
| `uikit/next/src/design/demo/DesignDemo.tsx`                              | screens, paging, window, `I` |
| `uikit/next/src/design/demo/InspectorDemo.tsx`                           | window, `I`                  |
| `uikit/next/src/design/demo/DesignCover.tsx`                             | Cover and Endpaper in Design |
| `uikit/next/src/design/demo/DesignWindow.tsx`                            | the slot closed, window, `I` |
| `uikit/next/src/design/demo/DesignWindow.css`                            | the slot closed              |
| `uikit/next/src/design/demo/state.ts`                                    | start fields                 |
| `uikit/next/src/frame/ShortcutsSheet/shortcuts.ts`                       | rows of 4.12                 |
| `uikit/next/src/pages/rd-design.ts`                                      | the new page                 |
| `uikit/next/src/design/scenarios/design-cover-narrow/01-cover-narrow.ts` | DV01–DV05                    |
| `uikit/next/src/design/scenarios/inspector/12-hidden-short.ts`           | IN12, IN13                   |
| `e2e/kit-next-design-cover-narrow.spec.ts`                               | new spec                     |
| `e2e/kit-next-frame-shortcuts.spec.ts`                                   | 35 rows, moved boxes         |
| `e2e/kit-next-book-keys.spec.ts`                                         | 35 rows                      |
| `e2e/kit-next-index.spec.ts`                                             | 8 Design features, 40        |
| `e2e/kit-next-pages.spec.ts`                                             | 40 pages                     |
| `docs/roadmap/P5/rd-design-cover-narrow.md`                              | item scope                   |

Tests: e2e only (kit demo); paint once on the Cover.
