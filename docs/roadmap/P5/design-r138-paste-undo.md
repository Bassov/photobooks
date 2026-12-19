# design-r138-paste-undo

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r138-paste-undo
Status: done

## Scope

- [x] **M358** (Designer parity rd-prod-w3 p14, Round 138; prod only): in Polka Design, typing on the page (the page's field, a live text frame), a paste of parts (clipboard text holding a `{tag}`) lands by the browser's own edit (`document.execCommand('insertText')`, new `insertIn` in `textModel.ts`) instead of `setRangeText`, so it sits on the field's undo stack: after Ctrl A, Ctrl X, Ctrl V, Ctrl Z takes the paste out, the next Ctrl Z brings the cut words back (chips with their tags); two pastes then Ctrl Z × n never show more copies than were pasted. The pick is set again before the insert so Chrome's open typing step (the cut just before) closes and the paste is its own step. Its native `input` hears the paste's `Put` (the pasted `Title` chips keep the clipboard's tags). A browser without that edit pastes as before (`putIn`).
- Other `putIn` / `setRangeText` writes in `src/polka/**` (the panel's `Insert` into the page field; the cut's fallback) stay as they are and are listed in the PR body with the reason.
- Touch-set: `src/polka/editor/design/text/textModel.ts`, `src/polka/editor/design/text/usePicks.ts`, `src/polka/editor/design/text/usePicks.test.ts`, `src/polka/editor/design/text/TypingField.test.tsx`, `e2e/polka-design-text-panel.spec.ts`.
- **Browser check:** Polka → a book → Design, a live text frame `Sea [Spread] abc`, double-click it, Ctrl A, Ctrl X, Ctrl V → `Sea [Spread] abc`; Ctrl Z → empty; Ctrl Z → `Sea [Spread] abc` with the `Spread` chip; never a doubled text.

## Done when

Page field: cut all + paste of parts + Ctrl Z removes the paste, the next Ctrl Z restores the cut (chips with their own tags); two pastes + Ctrl Z × n never show more copies than were pasted; unit tests in `usePicks.test.ts` and `TypingField.test.tsx` cover these; e2e `M358` in `e2e/polka-design-text-panel.spec.ts` green; M349/M353/M355/M357 and `Insert` checks unchanged; A green; `pnpm test:e2e:changed:quiet` green.

## Done note

`pasteParts` pastes parts through `insertIn` (`textModel.ts`): the pick is set again (Chrome otherwise folds the paste into the cut's still-open typing step, one Ctrl Z then undoes both), then `document.execCommand('insertText')`; while it runs `putOf` hands the native `input` the paste's `Put`, so pasted `Title` chips keep the clipboard's tags. Absent or refused: `putIn` as before. Unit: `usePicks.test.ts` (selection reset before the insert, the `Put` heard, fallback, cleanup on throw), `TypingField.test.tsx` M358 (browser-like undo stack: cut all + paste + Ctrl Z × 2, two pastes + Ctrl Z × 3, a pasted chip takes the clipboard's tag). e2e `M358` in `polka-design-text-panel.spec.ts` green. Known limit: a `{title}` chip cut, a different `{bookTitle}` chip pasted, both undone → the cut chip returns as `{bookTitle}` (the `kept` pool cannot tell an undo from a delete; needs an `inputType`-aware second mechanism).
