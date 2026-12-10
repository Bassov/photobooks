# kit-keys-wrap

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item kit-keys-wrap
Status: done

## Scope

- [ ] On new-kit feature pages the Notes card's Keys column wraps a long key line inside its column (it ran
      over the Edges column: `.pk-pg-keys > div` had `white-space: nowrap` above 720); the key cap stays one
      line, does not shrink and sits at the first line of text; short rows look as before (gap 9 px).
- [ ] New `e2e/kit-next-keys-wrap.spec.ts`: on `#/feature/open-save-project` at 1440×900 and 1280×800 every
      keys row ends inside its column, the long row is taller than one line, every cap is one line high; a
      sweep over every feature page in the index finds no keys row overflowing its column.
- **Files:** `uikit/next/src/kit/PageParts.css`, `e2e/kit-next-keys-wrap.spec.ts`.
- **Done when:** the e2e passes; kit-next-pages / kit-next-widths / kit-next-index green unedited.
- **Browser check:** `/uikit/next/#/feature/open-save-project` at 1440×900: the long Keys line wraps,
  nothing covers the Edges column.
