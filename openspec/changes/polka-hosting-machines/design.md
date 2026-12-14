## Decisions

1. Factory machines (`getState` / `subscribe` + actions) with injected deps that default to the real `.ts` functions. Tests run them on fake R2 / fake Cloudflare with no module mocks. No singleton: P45b places them.
2. Results always land in the state; only a new round (`change`, `cancel`) drops late answers.
3. Security: the token is `start`'s argument and the client lives in the closure; the secret is `connect`'s argument. Messages come from the redacting `cfApi` / `r2Errors`. A throw becomes a fixed sentence. Nothing logs.
4. Seam: one-shot hooks behind the literal `DEV || VITE_TEST_FIXTURES === '1'`. `window.__photobooksHosting` exists in test builds only. It answers with codes and never sees a credential.
5. `hostingWords` templates are functions, proven word for word against their source text.

## Touch-set & Test Plan

- Files: `src/editor/hosting/keysMachine.ts`, `src/editor/hosting/keysMachine.test.ts`, `src/editor/hosting/setupMachine.ts`, `src/editor/hosting/setupMachine.test.ts`, `src/editor/hosting/hostingWords.ts`, `src/editor/hosting/hostingWords.test.ts`, `src/editor/hosting/hostingTestApi.ts`, `src/editor/hosting/hostingTestApi.test.ts`.
- Gate config: `knip.json`, one production entry for the three machine files until P45b mounts them (`knip --production` reports test-only files).
- Reuse: `fakeCloudflare` / `fakeR2` helpers, `hostingSetupModel`.
- Tests: U1–U6 unit; U7 = no old file in the diff.
