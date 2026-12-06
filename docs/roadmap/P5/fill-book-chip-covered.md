# fill-book-chip-covered

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item fill-book-chip-covered
Status: done

## Scope

- [ ] The dock head (Fill book, Unplaced, Sort, Add folder) stays at its place while a folder import runs and when it ends. Cause: the import / rescan status row sat in flow above the strip, so it grew the bottom-anchored dock while it showed. `placed-count` reaches the full count while `Importing 11 / 12…` still shows, and when the row goes away the head drops ~30 px. A hit test at the chip's old centre then misses it (`e2e/fill-book.spec.ts:83`, CI #771 / #788). Fix: the status renders as one shrinkable line inside the fixed 40 px dock head, between the count and the chips.
- **Done when:** with CPU throttle 4×, the chip box measured in the same task the status row first lays out equals the box after the import ends, and the chip centre hits the chip. `e2e/fill-book.spec.ts` passes `--repeat-each=10`.
- **Browser check:** add a 12-photo folder at 1440 × 900: `Importing N / 12…` shows in the dock head between the count and Fill book, and no chip moves when it goes away.
- **UI kit:** no kit design for import progress (the kit has no import state); the head layout and chips are unchanged at rest.
