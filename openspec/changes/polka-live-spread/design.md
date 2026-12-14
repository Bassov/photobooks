## Decisions

1. Reuse `pageLabel(index, book.spreads.length)` from `src/core/pages.ts` (the pager's own label, already used by the plan list and Spreads panel): first `1`, inner `2i–2i+1` with an en dash, a single last page `2i`. Every spread `i` maps to pages `2i, 2i+1`, so the brief's literal `7–8` is the format example; spread 4 (index 3) reads `6–7`.
2. Find the spread by id, not object identity, so a caller holding an equal copy (e.g. `frozen()` in `applyBookOp`) gets the label; a spread missing from the book prints `''` (before: `0`).
3. No caller edits: every path already calls `resolveTextContent(book, spread, frame)` with the real book. Screen and PDF via `resolveSpread` (`pagePainter.ts`, `paintPdf.ts` `resolveAll`); site via `buildSiteTree.ts` `siteBook` (book before stripping). Other callers (`clipboard.ts`, `frames.ts`, `applyBookOp.ts` `frozen`, `parentChanges.ts`, `liveCaption.ts` `tokenValue`) get the same text for free.

## Touch-set & Test Plan

| Path                                                               |
| ------------------------------------------------------------------ |
| `src/core/text/resolveText.ts`                                     |
| `src/core/text/resolveText.test.ts`                                |
| `src/core/pdf/paintPdf.spreadTag.test.ts`                          |
| `src/site/export/buildSiteTree.spreadTag.test.ts`                  |
| `openspec/changes/polka-live-spread/proposal.md`                   |
| `openspec/changes/polka-live-spread/design.md`                     |
| `openspec/changes/polka-live-spread/tasks.md`                      |
| `openspec/changes/polka-live-spread/specs/layout-geometry/spec.md` |
| `docs/roadmap/P5/polka-live-spread.md`                             |

- Reuse: `pageLabel`; test fixtures `makeBook` / `makeSpread` / `makeFrame`, `pdfText.test-helpers`, `siteExport.test-helpers`.
- Unit: first / middle / last / single, anchored + empty anchor, by-id + missing spread, no-`{spread}` text unchanged, `resolveSpread` equals resolver (screen). PDF page text and site `book.json` static text equal the resolver. Existing `{spread}` pins (`textFrame.test.ts`, `resolveSpread.text.test.ts`) stay unedited: they sit on spread 1 (`1`) or the last of two spreads (`2`), where the label equals the old number. No e2e (no UI).
