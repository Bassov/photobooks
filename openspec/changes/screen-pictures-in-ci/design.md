## Decisions

1. One spec, `e2e/polka-screen-pictures.spec.ts`, walks the screens of `polka-a11y.spec.ts` on the test library `one` (seeded generated photos), 15 pictures: Start (empty, books, books at 390 px), Plan, Arrange, the Layouts sheet, Design, cover, four Settings sections, Finish, Preview closed and reading.
2. `playwright.config.ts` `expect.toHaveScreenshot`: animations disabled, caret hidden, CSS scale (one density), `maxDiffPixels: 0`. Each picture waits for fonts, decoded images, quiet frames and a saved book; a value that differs per run (preview cache bytes) is masked.
3. Pictures in Playwright's default `<spec>-snapshots/*-chromium-linux.png`, remade only in the PR that means the change.
4. CI: the `e2e` shard pick adds the spec to a scoped list; a full run lists it already.
5. Reviewer rule: row `pictures` in `quality/review-checklist.md`.

## Touch-set & Test Plan

- `e2e/polka-screen-pictures.spec.ts` + its snapshots.
- `playwright.config.ts`: screenshot defaults (gate config: a strict comparison where none existed).
- `.github/workflows/integration.yml`: one line in the shard pick.
- `quality/review-checklist.md`: one row.
- Proof: the spec's own tests break the toolbar (4 px shift, hidden icon) and expect a mismatch; 20 repeats locally.
