## Proposal

Roadmap: `docs/roadmap/P5/polka-book-settings-print.md` (SoT, Done when S1–S8); UI ref `uikit#/feature/book-settings`.

### Scope out

- Interface size (D8, S9), a cm/mm switch, a link to Settings.
- Built-in shops beyond Generic (catalog pending).

### Delta / Risk

- The value's bleed becomes the book's own (no longer clamped), so the kit's bleed warning follows `printIssues`.
- The size button turns on: two polka e2e "off" pins move. No page scroll; a short window scrolls only inside the
  popover.
