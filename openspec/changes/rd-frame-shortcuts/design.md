## Decisions

1. `ShortcutsSheet` is its own dialog, not `ui/Dialog` (that one needs a confirm row, has no ×, and its scrim is fixed to the window).
2. It portals into `.pk-frame` with an absolute scrim, so `@container editor` folds it to two columns in a 1024 frame (spec 2: nothing fixed inside the root).
3. Scrolling: rd-foundation-1 §3's rule (title and × stay, the columns scroll).
4. Focus: react-aria `FocusScope` (contain, focus on ×); the top bar records the opener and focuses it on close.
5. `shortcuts.ts` holds rows as tokens; `capsFor` maps macOS glyphs; `isMac` reads `platform=mac`, else the user agent.

## Touch-set & Test Plan

| Path                                                                    | Why                         |
| ----------------------------------------------------------------------- | --------------------------- |
| `uikit/next/src/frame/ShortcutsSheet/ShortcutsSheet.tsx`                | the sheet                   |
| `uikit/next/src/frame/ShortcutsSheet/ShortcutsSheet.css`                | its look                    |
| `uikit/next/src/frame/ShortcutsSheet/shortcuts.ts`                      | rows, caps, platform        |
| `uikit/next/src/frame/TopBar/TopBar.tsx`                                | open state, menu row, mount |
| `uikit/next/src/frame/TopBar/barDemo.ts`                                | `?` key, starting state     |
| `uikit/next/src/frame/demo/state.ts`                                    | `BarStart.shortcutsOpen`    |
| `uikit/next/src/frame/scenarios/editor-chrome-toolbar/13-shortcuts.tsx` | A13                         |
| `e2e/kit-next-frame-shortcuts.spec.ts`                                  | R4 checks                   |
| `e2e/kit-next-frame-shell.spec.ts`                                      | scenario pins 12 → 13       |

- Reuse: `Kbd`, `IconButton`, `BarScenario`, `paintProbe`.
- Tests: e2e for every R4 check line (box, rows, keys, focus, macOS, two columns, scroll, paint).
