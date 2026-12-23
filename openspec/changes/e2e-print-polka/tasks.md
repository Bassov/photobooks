## Implementation

- [x] 1. `pdf-matches-screen` on Polka: `e2e/polka-print-matches-screen.spec.ts` (M1, M2 the harness on `?ui=polka`; M3 Saturation −100 grey in Design and in the exported PDF).
- [x] 2. `print-perf` on Polka: `e2e/polka-print-perf.spec.ts` (P1 functional; two `frame-budget gates`: paint and 2-up imposing while a frame is dragged in Design and the table zooms).
- [x] 3. `printer-presets` gaps: `e2e/polka-print-shop-pick.spec.ts` (K1 own shop's minimum warns, Undo / Redo of the pick; K2 low-res from the shop's Warn under, Undo clears; print-shop-switch gate).
- [x] 4. `print-dialog` gaps in `e2e/polka-finish-pdf.spec.ts`: P6 sizes said = bytes written; P7 both booklets (2 PDF pages a sheet, no cover file, 4-up long-edge words); P9 retried file is a PDF.

## Manual test scenarios

N/A: e2e specs only, no interface change (the task's Browser check is N/A).
