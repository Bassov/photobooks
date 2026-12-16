## Decisions

1. `runPdfCheck` probes each photo source it gets with `decodesForPrint` (`rasterizePhoto.ts`): a JPEG / PNG signature passes as is, any other file must open in `createImageBitmap`, the painter's own decoder. A failure sets the new asset status `unreadable`; `preflight` turns it into `asset-unreadable` (pages) or `cover-asset-unreadable`. No source (missing) → no probe.
2. Severity `warning`, fix `relink-asset`: the PDF still exports with blank paper there; a shop does not refuse it.
3. The issue carries `file` (basename of `relativePath`); the Print dialog row (`preflightText`) names it. `finishRows` gets count text only: polka rebuilds its issues from rows without files.
4. Security: the probe runs only inside the existing PDF worker on blobs it already receives; no new message type, no blob URL; each `ImageBitmap` is closed.

## Touch-set & Test Plan

- Files: `src/core/pdf/rasterizePhoto.ts`, `src/core/pdf/pdf.worker.ts`, `src/core/print/preflight.ts`, `src/core/print/preflightText.ts`, `src/core/print/finishCheck.ts`.
- Reuse: `preflight` asset status, `createImageBitmap` as `rasterizePhoto` uses it.
- Tests: `pdf.worker.heic.test.ts` (rows by file and page, fails on main); `rasterizePhoto.test.ts` (probe); `paintPdf.heic.test.ts` (stubbed decoder → embedded); `preflight.test.ts`, `preflightText.test.ts`, `finishCheck.test.ts` (rule, texts). No e2e: no UI change.
