## Proposal

Roadmap: `docs/roadmap/P5/design-r96-text-frame.md` (scope / Done when / Browser SoT).

### Scope out

- Old editor Text tool (`frameGesture.ts` commitText) keeps Caption.
- No `uikit/**` edits; no new Frame section.

### Delta / Risk

- `addTextFrame` gets optional `styleId` (default `caption`), so creation is one undo step.
- e2e locks: empty (click → empty Body frame, caret 9.71 px), happy/interact (type, Esc → `Text`, `Frame`, X/Y/W/H = rect).
