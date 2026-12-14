## Decisions

1. Each machine is a factory, `createKeysMachine(deps)` / `createSetupMachine(deps)`, returning `getState()`, `subscribe(listener)` (a `useSyncExternalStore` pair) and the actions. Deps default to the real `src/publish` / `src/editor/*.ts` functions; tests inject fake R2 / fake Cloudflare `fetch` and a fake IndexedDB, with no module mocks. No singleton: P45b decides where the machine lives.
2. Results always land in the state. No action is dropped because a screen left (today: the summary is read again on mount). Only `change()` / `cancel()` start a new round, which drops late answers of the old one, as the old `round` ref did.
3. Keys: `way: 'setup' | 'manual'` is the way that opens with no key (`setup` at first). `forget()` sets it from `summary.origin`. `replace()` sets `replacing` and `phase: 'none'`; `cancelReplace()` puts back the summary's phase. A failed `recheck` keeps the key (`status` patched into `summary`).
4. Security: the setup token is only an argument of `start` and lives in the closure's `CfApi`. The R2 secret is only an argument of `connect`. Messages come from `cfApi` / `r2Errors`, which already redact. A throw inside a run becomes `other` with a fixed sentence, never `String(error)`. Nothing logs.
5. Seam (`hostingTestApi.ts`): module-level, one-shot hooks. `checkGate()` before `connectHosting` / `recheckHosting`. `seamRows(gen, plan, signal)` holds or fails a row on its `running`, before the row's call runs. Both are inert unless `DEV || VITE_TEST_FIXTURES === '1'` (literal, folded in prod). `exposeHostingTestApi(win)` → `window.__photobooksHosting`.
6. `hostingWords.ts`: templates are functions. The test proves each one word for word against the source text of its origin file.

## Touch-set & Test Plan

- Files: `src/editor/hosting/{keysMachine,setupMachine,hostingWords,hostingTestApi}.ts` + `*.test.ts`.
- Reuse: `fakeCloudflare` / `fakeR2` test helpers, `hostingSetupModel` (`applyRowState`, `failedRow`, `setupTarget`).
- Tests: U1–U6 unit tests; U7 = `git diff` shows no old file touched.
