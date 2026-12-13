# craft-flag-stores-a

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item craft-flag-stores-a
Status: done

## Scope

Craft review step 7, part 1 of 3 (Owner 2026-12-13): one small helper for the simple "flag store" modules (one `let`, `subscribe` / `get` / `set`), and the first five modules moved onto it. Pure restructure, kind cfix: no behaviour, UI or design change; product code only (`src/**`). The other 12 flag-store modules are parts 2 and 3 and stay untouched; no large domain stores.

- [ ] `src/editor/flagStore.ts`: `createFlagStore<T>(initial, equals?)` returning `subscribe` / `get` / `set` / `reset`; `set` with an equal value does not notify (as every module does today); `reset()` restores the initial value and notifies listeners when the value changes
- [ ] `guidesView.ts`, `rulersView.ts`, `gridView.ts`, `snapHint.ts`, `emptyGalleryHint.ts` use the helper, module by module, with every exported name and signature kept (callers untouched)
- **Browser check:** N/A (no UI change); the existing guides / rulers / grid / snap / empty-hint e2e specs are the check
- **Done when:** the 5 modules use the helper and their total line count drops (before/after in the PR); the helper's unit test covers subscribe/unsubscribe, set notifies, equal set is silent, reset notifies and restores initial; all existing unit and e2e tests green with no test changed except where a test reached into a removed private; no new test pins the old shape
