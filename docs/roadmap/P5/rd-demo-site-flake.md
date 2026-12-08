# rd-demo-site-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-demo-site-flake
Status: done

## Scope

`e2e/kit-next-demo-site.spec.ts` (rd-demo X11) «stays one» fails intermittently in `painted()`: `expect(shown).toHaveLength(1)` gets 0 (no copy of the site's Title frame on 7–8 stands on top at its centre). Seen on #957 run 48017680973, main 0bc027c run 48029204898, #961 run 48027271875; none of them touches the test or the site.

- [x] Cause found and named: the test probed before the reader landed on view 4 (`jump` marks the tab at once and turns the leaf only once view 4's pictures are in), reproduced deterministically by delaying images 300 ms
- [x] The test waits for the reader's landed state (both open pages draw view 4's spread, the leaf down); `toHaveLength(1)` kept, no timeouts, retries or `force`
- [x] Every `painted()` / `onTop()` / `elementsFromPoint` caller of the site reader in `e2e/kit-next-*` listed in the PR body as fixed or left out with a reason
- **Browser check:** `#/demo` Cover › blue › Whole book › rename › Publish › Open site › open the book › tab 7–8: the reader turns one leaf and lands on 7–8, the Title painted on top
- **Done when:** `pnpm test:e2e:quiet e2e/kit-next-demo-site.spec.ts --repeat-each=10` passes 10/10 locally; cause with evidence in the PR body
- **Hard nos:** no edits under `uikit/next/src/design/**`, `cover/**`, `masters/**`, `book/**`, `ui/**`, `icons.ts`, `kit/**`, `styles/**`, `uikit/src/**`, `src/**`, `uikit/scripts/qa.mjs`, `openspec/`; no loosened checks
