# design-r137-cut-undo

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r137-cut-undo
Status: done

## Scope

- [x] **M357** (Designer parity rd-prod-w3 p13, Round 137; prod only): in Polka Design, typing on the page (the page's field, any text frame), a pick cut with Ctrl X goes out by the browser's own delete (`document.execCommand('delete')`) after the clipboard is written, so its `input` lands the cut through `titlesAfter` as Backspace does: the field's Ctrl Z brings the cut words back (a `Title` chip with its own tag), a further Ctrl Z undoes the typing before it, and Ctrl A + Ctrl X, Ctrl Z, Esc keeps the text. A browser without that edit cuts as before (`putIn`).
- Other `putIn` / `setRangeText` writes in `src/polka/**` (Paste of parts in the page field, the panel's `Insert` into the page field) stay as they are and are listed in the PR body with the reason.
- Touch-set: `src/polka/editor/design/text/usePicks.ts`, `src/polka/editor/design/text/usePicks.test.ts`, `src/polka/editor/design/text/TypingField.test.tsx`, `e2e/polka-design-text-panel.spec.ts`.
- **Browser check:** Polka → a book → Design, double-click a text frame, type `Sea abc def`, Shift ← × 3, Ctrl X → `Sea abc `; Ctrl Z → `Sea abc def`; Ctrl Z → earlier typing undone; Ctrl A, Ctrl X, Ctrl Z, Esc → the text stays.

## Done when

Page field: a cut pick comes back by Ctrl Z (chips with their own tags), a further Ctrl Z undoes earlier typing, Ctrl A + Ctrl X, Ctrl Z, Esc keeps the text; unit tests in `usePicks.test.ts` and `TypingField.test.tsx` cover these; e2e `M357` in `e2e/polka-design-text-panel.spec.ts` green; M349/M353/M355 and `Insert` checks unchanged; A green; `pnpm test:e2e:changed:quiet` green.

## Done note

`copyPick` writes the clipboard, then cuts with `document.execCommand('delete')` on the focused field: the browser's native `input` lands the cut through `titlesAfter` (the chips go to `kept`, the field's Ctrl Z brings them back with their tags, M355 order), and the cut sits on the browser's undo stack above the earlier typing. Without the command (happy-dom) or when refused, `putIn` as before. Unit: `usePicks.test.ts` (delete path + refused fallback), `TypingField.test.tsx` M357 (a browser-like undo stack: words back, earlier typing undone, chips with own tags, Ctrl A + Ctrl X, Ctrl Z, Esc keeps the text). e2e `M357` in `polka-design-text-panel.spec.ts` green; Chrome undoes this field's typing a letter at a time, so the second Ctrl Z check accepts any shorter earlier text.
