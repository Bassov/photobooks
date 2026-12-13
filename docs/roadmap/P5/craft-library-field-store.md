# craft-library-field-store

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item craft-library-field-store
Status: done

## Scope

- [ ] One library-field store factory (`src/editor/libraryFieldStore.ts`) builds the three `library.json` stores (`savedTemplates.ts`, `printProfilesStore.ts`, `siteSettingsStore.ts`); each keeps only its field, type, normaliser and extras (craft review step 4, comment 8). Public exports keep their names and behaviour; the per-store normalisers and `readLegacyTemplates` stay outside the factory.
- [ ] One write queue to `library.json` shared by all three stores, so two stores' read-modify-write never drops the other's field.
- **Browser check:** N/A (no UI change); unit tests pin the shared queue, `pnpm test:e2e:changed:quiet` covers templates, print presets and site settings.

## Done when

- The three stores are built from the factory; `git diff --stat` shows a net reduction of ≥150 lines in the three files plus the factory (tests excluded), numbers in the PR body.
- A unit test writes from two stores back to back (and while a write is pending) and `library.json` ends with both fields; it fails on main.
- Factory unit tests: load, commit, subscribe/notify, sessionOnly, failed write, seed from query, reset for tests; existing store tests pass unchanged.
- `pnpm test:e2e:changed:quiet` green; Stryker on the factory not below the three stores' current scores.

Out of scope: two tabs overwriting `library.json` (finding 13, a later item on this factory).
