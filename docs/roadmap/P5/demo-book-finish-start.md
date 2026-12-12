# demo-book-finish-start

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item demo-book-finish-start
Status: done

## Scope

- [x] B8 of rd-demo-book (Designer Spec §4, §6): Finish (finish-sheet, pdf-export, in-app-publish, static-export), Start (first run, library, books, unsupported) and Settings pages show the Thailand book; the Books tile of the sample is drawn (photo 91 at 640 and the title in the cover's front face); every `e2e/kit-next-finish-*`, `kit-next-start-*`, `kit-next-settings-*` spec updated to the book's values.
- **Browser check:** `/uikit/next/#/full/finish-sheet?scenario=At%20rest` lists `110 pages, within Generic's 20–120` and `1 photo under 150 ppi` with Show; `#/full/recents-home?scenario=Books` draws the Thailand tile with its title.
