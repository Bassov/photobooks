## Implementation

- [x] 1. Reproduce: `runPdfCheck` test with a placed HEIC the runtime cannot decode expects an `asset-unreadable` row naming file and page (fails on main: 5 of 8 in `pdf.worker.heic.test.ts`).
- [x] 2. `decodesForPrint` probe in `rasterizePhoto.ts` + tests (`rasterizePhoto.test.ts`).
- [x] 3. `preflight`: `unreadable` status, `asset-unreadable` / `cover-asset-unreadable` rules, issue `file` (`preflight.test.ts`).
- [x] 4. Row texts in `preflightText.ts` and `finishCheck.ts` (`preflightText.test.ts`, `finishCheck.test.ts`).
- [x] 5. `runPdfCheck` probes placed and front cover photos (`pdf.worker.heic.test.ts`).
- [x] 6. Painter test: a decodable HEIC (stubbed decoder) is embedded, not skipped (`paintPdf.heic.test.ts`).
- [ ] 7. PR body: callers that turn a placed photo into print pixels (`paintBookPdf`, `paintCoverPdf` via `embedPhotos`), review-f6a tests untouched.

## Manual test scenarios

N/A: no UI change (worker check rows covered by unit tests; Chromium cannot decode HEIC, so the row is reachable only with a real HEIC file).
