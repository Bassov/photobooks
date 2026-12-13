## Implementation

- [x] 1. Factory `src/editor/libraryFieldStore.ts` with the shared `library.json` queue (`libraryFieldStore.test.ts`).
- [x] 2. `savedTemplates.ts`, `printProfilesStore.ts`, `siteSettingsStore.ts` built from the factory; exports unchanged (existing store tests pass unchanged).
- [x] 3. Cross-store unit tests: two stores back to back and while a write is pending keep both fields (fail on main's three queues).

## Manual test scenarios

N/A — no UI change; persistence is covered by unit tests and the changed e2e specs.
