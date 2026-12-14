## Decisions

1. Schema: `cover.style.titleFontFile?` and `cover.fonts?` (`{ name, file }`, `file` a bare `.ttf`/`.otf` name), optional, no version bump.
2. Store: `LibraryFileHandle` gains `getBytes` / `writeBytes`; `layout.ts` `writeBookFile` / `readBookFile` → `read` | `gone` (`NotFoundError`) | `unread`.
3. PDF: `paintCoverPdf` takes an optional `readBookFile`; a loaded file sets the title and spine (upright, via `withOwnFont`); otherwise the built-in face and `result.titleFont = { file, lost }`. No `titleFontFile`: main's path. The PDF worker path is unchanged.
4. Finish check: `titleFont` → one `look` Cover row (`shows: 'font'`), `gone` and `unread` in their own words.
5. Security: see the proposal; only the book's own folder is read or written, any fontkit throw is `unread`.

## Touch-set & Test Plan

| File                                               |
| -------------------------------------------------- |
| `src/core/schema.ts`                               |
| `src/core/schema.test.ts`                          |
| `src/project/fsa/handles.ts`                       |
| `src/project/fsa/handles.test.ts`                  |
| `src/project/fsa/memoryDirectory.ts`               |
| `src/project/fsa/memoryDirectory.test.ts`          |
| `src/project/fsa/browserDirectory.test-helpers.ts` |
| `src/project/fsa/layout.ts`                        |
| `src/project/fsa/layout.test.ts`                   |
| `src/core/pdf/pdfFonts.ts`                         |
| `src/core/pdf/paintCoverPdf.ts`                    |
| `src/core/pdf/paintCoverPdf.ownFont.test.ts`       |
| `src/core/print/finishCheck.ts`                    |
| `src/core/print/finishCheck.test.ts`               |

- Reuse: `loadOwnPdfFont`, `isNotFoundError`, the gate's Lato fixture.
- Tests: per M1–M4, plus layout `gone` / `unread` and the handles' bytes. No e2e (no UI).
