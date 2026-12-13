## Decisions

1. `createLibraryFieldStore<T>(spec)` owns value, bound library, write target, listeners, `get` / `commit` / `bind` / `subscribe` / `settled` / `reset`. The spec gives `empty`, `load(meta, pending)` (normaliser; may ask for a write-back + `onWritten`), `store(meta, value)` (field placement), `writeFailedStatus`, `seed`, optional `seedOnFirstRead` and `onChange`.
2. One module-level queue in the factory for every instance; `settled()` and each store's `reset` act on it (tests reset per file).
3. Store extras stay in the stores: the templates legacy import (via `load` → `rewrite` / `onWritten`) and lazy first-read seed (`seedOnFirstRead`), print profiles' `setBookPrintProfiles` (`onChange`), site settings' normalise-and-skip-equal `commit` wrapper.
4. Thin exports become `export const x = store.method` (closures, no `this`), so names and signatures stay.

## Touch-set & Test Plan

| Path                                           |
| ---------------------------------------------- |
| `src/editor/libraryFieldStore.ts`              |
| `src/editor/libraryFieldStore.test.ts`         |
| `src/editor/savedTemplates.ts`                 |
| `src/editor/printProfilesStore.ts`             |
| `src/editor/siteSettingsStore.ts`              |
| `docs/roadmap/P5/craft-library-field-store.md` |

- Reuse: `createMemoryLibraryStorage` (+ `setLockedElsewhere` / `setPermissionRequired`) for failures.
- Unit: factory tests (load, pending commits, rewrite/onWritten, onChange order, session-only, failed writes ×3, stale/unreadable load, same-library rebind, first-read seed, reset); cross-store tests through the real stores (back to back; while a write is held) — both fail on main.
- Existing store tests unchanged; e2e: `pnpm test:e2e:changed:quiet`.
