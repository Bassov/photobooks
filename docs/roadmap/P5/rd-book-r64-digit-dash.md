# rd-book-r64-digit-dash

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-r64-digit-dash
Status: done

## Scope

- [ ] rd-book round 64 (Designer parity 2026-12-08, Must M202), kit only (`uikit/next/`): the book's page ranges go
      through `ui/NumRange`, so the en dash between two digits is drawn 1.45× wide with 0.1em each side (rule of
      M165/M197): the flatplan label (`1–2` 18.19 wide, was 14), the missing-files review row (`pages 1–2` 54.28, was 49) and the tray-remove dialog sentence (335.38, was 333). `1 missing` / `1 empty` start where the mock-up has
      them. Texts without a digit range keep their bare text. M7's label fold keeps its rule.
- **Browser check:** `e2e/kit-next-book-r64-dash.spec.ts` at 1440×900 on `#/full/missing-files`,
  `#/full/spread-list-panel` and `#/full/tray-photos`.
