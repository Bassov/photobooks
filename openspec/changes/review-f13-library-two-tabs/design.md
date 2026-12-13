## Decisions

1. `updateLibrary(change)`: the change gets `library.json` as read inside the write; FSA runs read → change → write under `navigator.locks` `photobooks:library:<folder name>` (no Web Locks or bare root: unlocked). Same-named folders share a lock: a wait, never a lost write.
2. Field stores swap `commit(value)` for `update(change)`: applied at once locally and again to the field as stored, so one entry's add / replace / remove keeps other tabs' entries. Changes made while a library loads are applied and written. After its last write a store shows the field as stored.
3. Other tabs: a BroadcastChannel of the lock name, posted after each FSA write; bound stores re-read behind their own writes. Focus / visibility would miss two side-by-side windows. Security: the message is a constant without data, same-origin only; the folder name is a lock key, never a path.
4. Gate: ESLint `no-restricted-syntax` bans `updateLibrary(<non-arrow>)` in `src/` outside tests.

## Touch-set & Test Plan

| Path                                      |
| ----------------------------------------- |
| `src/project/types.ts`                    |
| `src/project/memory.ts`                   |
| `src/project/fsa/fsaLibraryStorage.ts`    |
| `src/project/fsa/libraryWriteLock.ts`     |
| `src/editor/libraryFieldStore.ts`         |
| `src/editor/savedTemplates.ts`            |
| `src/editor/printProfilesStore.ts`        |
| `src/editor/siteSettingsStore.ts`         |
| `src/editor/export/exportSiteRun.ts`      |
| `src/editor/session/libraryActivation.ts` |
| `eslint.config.js` (gate)                 |
| `e2e/library-two-tabs.spec.ts`            |

- Unit: `libraryWriteLock.test.ts` (two FSA storages, one root: both entries kept, other tab told); `libraryFieldStore.test.ts` (change over stored field, notice re-read).
- e2e: `library-two-tabs.spec.ts`, 3 cases, red on main.
