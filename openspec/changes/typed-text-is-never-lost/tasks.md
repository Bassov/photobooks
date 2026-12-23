## Implementation

- [x] 1. Shared `typingDraft` store: write after idle, flush on leave / unmount, waiting state (`src/editor/typingDraft.test.ts`).
- [x] 2. Caption, cover title / back / spine, book title, master name write through it, one step, Esc takes it back (`src/polka/editor/spread/SpreadHost.test.tsx`, `src/polka/cover/useCoverText.test.ts`, `src/polka/editor/frame/Bar.test.tsx`, `src/polka/editor/masters/edit/MasterPanel.test.tsx`).
- [x] 3. Save word says `Unsaved changes` while text waits (`barModel.test.ts`, `Bar.test.tsx`).
- [x] 4. e2e: the item's steps end with the caption kept after reload (`e2e/polka-typed-text-kept.spec.ts`).

## Manual test scenarios

1. Library book, spread 2–3, photo on page 3, Caption, type "Sunset at the lake" without Enter, wait 3 s, reload: the caption is there; while typing the bar does not say Saved.
2. Click the book title, type "Lake days" without Enter, wait, reload: the title reads "Lake days".

manual-qa: problem — the run is blocked at the welcome screen (`start-session` click intercepted by its header), never reaching the editor. Scenarios 1 and 2 are covered by e2e instead: OK — `e2e/polka-typed-text-kept.spec.ts` (2 passed; the caption test fails with the fix reverted: bar said `Saved`).
