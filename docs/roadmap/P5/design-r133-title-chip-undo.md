# design-r133-title-chip-undo

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r133-title-chip-undo
Status: done

## Scope

- [ ] **M353** (Designer parity rd-prod-w3 p11; follows #1408, M349): Polka Design, a text frame whose words hold the old `{title}` (e.g. `Sea {title} {spread}`). In the Text panel's field, Backspace over the `Title` chip, then Ctrl Z in the field brings the chip back as `{bookTitle}`: the page prints the book's title instead of the photo's. Intended: the chip keeps its own `{title}`, as the page's own field already does (G11 → G12). `TextPanel` keeps the `Title` chips its stay took out, the same way `TypingField` does; `Insert` `Title` stays `{bookTitle}`.
- **Done when:** panel field, Backspace over `Title` then Ctrl Z restores `{title}` (page prints the photo title); page field and Insert `Title` unchanged; unit test through the panel field's own undo; one check in `e2e/polka-design-text-panel.spec.ts`.
- **Browser check:** e2e `polka-design-text-panel.spec.ts` (M349 test extended with the panel field's Backspace + Ctrl Z).
