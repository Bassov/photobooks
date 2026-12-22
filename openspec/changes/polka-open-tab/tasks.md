## Implementation

- [x] 1. Tab title in Polka's editor surface (`useBookTabTitle`), unit test. — `src/polka/screens/editor.tsx`, `src/polka/screens/editor.test.tsx`
- [x] 2. `mountPolka` installs the stale-chunk window recovery, unit test. — `src/polka/mountPolka.tsx`, `src/polka/mountPolka.test.tsx`
- [x] 3. `PreviewChunkBoundary` around the lazy Preview with the kit toast and manual Reload, unit tests. — `src/polka/preview/PreviewChunkBoundary.test.tsx`, `src/polka/preview/PreviewLayer.failed.test.tsx`
- [x] 4. e2e `e2e/polka-open-tab.spec.ts`: title follows open / rename / Books; 404 Preview chunk → one reload with the edit kept; second failure → Reload. — 2 passed locally
- [x] 5. `editor-shell` delta: tab title names the open book. — synced into `openspec/specs/editor-shell/spec.md`, commit ab0672d2

## Manual test scenarios

1. Open a book in Polka (`/?ui=polka`), rename it in the bar, go back to Books: the tab title reads `<book>, Polka`, then the new name, then `Polka`.

- problem: `pnpm agent manual-qa` could not launch (Playwright 1.66 wants chromium_headless_shell-1259, not downloaded on this host).
- OK: scenario 1 run as `e2e/polka-open-tab.spec.ts` "the tab title follows open, rename and back to Books" on Chromium 1254 (passed; also reopens the book from Books).
