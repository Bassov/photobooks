## Decisions

1. The folder lives in `SettingsDemo` (`LibraryFolder`, default `POLKA`), so it stays when another section is picked; `LibrarySection` reads name, `folderPath` and `books.length` from it.
2. `ChangeFolderDialog` is imported unchanged. Its `StartQuestion` portals into the closest `.pk-start`, so `SettingsDemo` renders a `pk-start pk-set-ask` holder with `display: contents` (Start's inherited type, no box); `.pk-set-host` gets `position: relative`, so the scrim (absolute) covers the Settings frame as on Start.
3. The toast reuses rd-start's `StartToasts` queue in the live `ToastRegion` (portal, landmark, clock paused under pointer/focus) with rd-start's words, key and 10 s. Focus returns by the dialog's own restore.
4. `SettingsStart.changeFolder?: boolean` opens the question at the start (ST05, name `Change folder` as the manifest lists).
5. No new tokens or primitives: kit tokens and `ui/` components only.

## Touch-set & Test Plan

| File                                                                   | Why                                   |
| ---------------------------------------------------------------------- | ------------------------------------- |
| `uikit/next/src/settings/demo/SettingsDemo.tsx`                        | folder, question, toasts              |
| `uikit/next/src/settings/demo/SettingsDemo.css`                        | host relative, holder contents        |
| `uikit/next/src/settings/demo/LibrarySection.tsx`                      | row from the folder                   |
| `uikit/next/src/settings/demo/words.ts`                                | Polka's words go (rd-start's folders) |
| `uikit/next/src/settings/demo/state.ts`                                | `changeFolder`, preset, `CHANGED_MS`  |
| `uikit/next/src/settings/scenarios/site-settings/05-change-folder.tsx` | ST05                                  |
| `e2e/kit-next-settings-change-folder.spec.ts`                          | T3 checks                             |
| `docs/roadmap/P5/rd-settings-change-folder.md`                         | item scope                            |

- e2e (empty / happy / interact): question as rd-start B10; Cancel / Esc keep Polka, focus back; choice → `Albums`, `3`, toast painted; `Switch back`; 10 s clock. No unit tests (kit demo).
