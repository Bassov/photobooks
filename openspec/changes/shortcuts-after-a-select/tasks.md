## Implementation

- [x] 1. `isTypingTarget` takes the event; a closed Select trigger keeps only `selectOwnsKey` keys; unit key table (key × trigger / open list / text field, fails on the old code) in `src/editor/isTypingTarget.test.ts`.
- [x] 2. Every key-event caller passes its event (design touch-set; commit 33bf5924, `e2e/polka-select-shortcuts.spec.ts`).
- [x] 3. e2e: Ctrl Z, Ctrl Shift Z, Ctrl S after a pick in Design, Settings and the cover (`e2e/polka-select-shortcuts.spec.ts`).

## Manual test scenarios

1. Design, Spread section: pick another master, press Ctrl Z at once: the pick is taken back. Type V on the same select: the tool does not change.
   - manual-qa: problem: harness blocked at the welcome screen (`start-session` click intercepted by its header), no product verdict.
   - OK by e2e: `e2e/polka-select-shortcuts.spec.ts` "the browser check" (Frame tool on, master pick, Ctrl Z restores the old master with focus on the trigger, V leaves Frame checked).
