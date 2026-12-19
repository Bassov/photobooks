# design-r128-title-book-token

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item design-r128-title-book-token
Status: done

## Scope

- [x] **M347** Polka's live part `Title` prints the book's title, not the named photo's (Designer parity rd-prod-w3 p9). Designer decision: `{title}` (old editor's text) keeps what it prints; Polka's `Title` writes a new token `{bookTitle}` that always resolves to the book's title, with or without a named photo, on the page, in the PDF and on the site.
- Files: `src/core/text/resolveText.ts` (+test), `src/polka/editor/design/text/textModel.ts` (+test), `src/polka/editor/masters/items/changes.ts` / `itemsModel.ts` (a lone `{bookTitle}` is a running head too, +tests), `src/core/schema.ts` comment; one check in `e2e/polka-design-text-panel.spec.ts`.
- Out: `uikit/**` (kit is right); live lanes' files (`e2e/polka-master-texts.spec.ts`, `src/render/SpreadView.tsx`, …).
- **Browser check:** Design mode, text frame with `From photo` = a photo with its own title, insert `Title` → the page shows the book's title; the field shows the `Title` chip.

## Done when

Text frame with a named photo whose meta title is set: Polka `Title` prints the book's title on the page (e2e), and `resolveTextItems` gives the book's title for the new token with a named photo, with none, and with a missing photo (unit), which covers PDF and site; `{title}` output unchanged in every existing test. Typecheck, lint, knip, unit tests green; `pnpm test:e2e:changed:quiet` green.
