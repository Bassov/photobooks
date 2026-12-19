# design-r120-copy-typing

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r120-copy-typing
Status: done

## Scope

- [x] **M337** (Designer parity rd-prod-w4 p3): on a spread in Design, the copy `Override on this spread` makes of a master text item takes prod's on-page typing (`TypingField`, `pk-typing-field`, one caret) like the spread's own text frame, from every entry point: double click, Enter on the selected copy, the changed item's menu `Edit text`. Typed words go into the copy (`editText` on the override), Ctrl Z undoes them as one step, the master's own item is unchanged, the panel's Text field shows the new words. Fixed once where typing finds its frame (`textFrameOf` / `textsOnSpread` in `src/polka/editor/design/text/textModel.ts` read the spread's copies beside its own frames); the PR body lists every "can this item be typed in" caller as fixed or left out.
- **Browser check:** e2e `polka-master-items.spec.ts` M337: for each entry point the copy's words (master A's `Свет и тени`) take typed text drawn on the page (painted, not only DOM), one Undo restores it, the master's item is unchanged; the spread's own text frame typing unchanged (`polka-design-text.spec.ts`).

## Done when

M337 holds in e2e at 1440 × 900 for all three entry points; M327 panel, M330 numbers, M317/M318, Hide / Reset to master and their toasts unchanged. typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green.

## Hard nos

No edits to `src/polka/plan/**`, `e2e/polka-cover-photo-paint.spec.ts`, `src/polka/editor/spread/**`, `uikit/**`, `eslint.config.js`, `scripts/**`, `.github/**`, `quality/**`, `.claude/**`.
