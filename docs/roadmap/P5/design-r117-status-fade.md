# design-r117-status-fade

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r117-status-fade
Status: done

## Scope

- [ ] **M334** (Designer parity rd-prod-w3 p5): every sentence the product flashes on the table's status line (`flashEditorStatus`: `This frame is locked. Ctrl L unlocks it`, `These frames are locked. Ctrl L unlocks them`, `The locked frame stays where it is`, `Guide locked`, the clipboard, Fill book and placed-badge lines) leaves with the kit's fade (`useLock`): whole for its time (2.5 s for the lock), then `is-out` for 240 ms, then gone; under reduced motion gone at once. A new sentence during the fade replaces it at once, whole (a new line, no fade of the old one over it). Fixed once in `src/editor/editorStatus.ts` (the status line's `{ text, out, id }`) and the polka table line (`frame/status.ts`, `TableArea.tsx`); no caller edits. A background autosave no longer cuts a flashed sentence short (it already spared pill statuses).
- **Browser check:** e2e `polka-design-copy-draw.spec.ts` M334: drag of a locked frame, the line whole 2450–2700 ms, `is-out` 200–450 ms, faded on the way out, one line at a time; an arrow during the fade puts a whole line in place at once (painted ink); reduced motion: no `is-out`, gone at 2.5 s.

## Done when

M334 holds in e2e at 1440 × 900; M331 (one-layout line) unchanged. typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green.

## Hard nos

No edits to `src/polka/editor/design/guides/**`, `uikit/**`, `src/polka/editor/masters/**`, `src/polka/editor/slots/Design.tsx`, `src/polka/cover/**`, `eslint.config.js`, `scripts/**`, `.github/**`, `quality/**`, `.claude/**`.
