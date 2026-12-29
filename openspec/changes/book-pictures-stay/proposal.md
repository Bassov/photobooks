## Proposal

Task: book-pictures-stay — Bug: scrolling a long book loads its pictures again and again (SoT: `.cache/agent/task.md`).

### Scope out

- More drawn rows: `planWindow` stays ±1 row (perf spec pins ≤3 outside).
- Tray, spread editor, Preview outside the lane: listed with numbers.

### Delta / Risk

- `image-tiers` delta: thumb-covered frames ask no working step; byte-bounded tier cache; the book's thumbs stay.
- e2e: empty → the book filled; happy → every photo in view each frame; scroll only in `section.pk-flatplan`, no page scroll.
