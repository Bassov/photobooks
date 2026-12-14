## Implementation

- [x] 1. Schema: `cover.style.titleFontFile` and `cover.fonts`, optional; round-trip test (M4). `src/core/schema.test.ts`, `src/project/fsa/layout.test.ts` (96baafeb)
- [x] 2. Store: `getBytes` / `writeBytes` on the file handle and its memory double; `writeBookFile` / `readBookFile` with `gone` / `unread`. `handles.test.ts`, `memoryDirectory.test.ts`, `layout.test.ts` (96baafeb)
- [x] 3. PDF: `paintCoverPdf` sets the title in the own face when it loads, else the built-in face and the reason (M1, M2, M3). `paintCoverPdf.ownFont.test.ts` (96baafeb)
- [x] 4. Finish check: the title-font row, `gone` vs `unread`. `finishCheck.test.ts` (96baafeb)

## Manual test scenarios

N/A (no UI; unit tests parse the PDF).
