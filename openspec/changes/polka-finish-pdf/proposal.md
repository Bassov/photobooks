## Proposal

Roadmap: `docs/roadmap/P5/polka-finish-pdf.md` (SoT; `rd-prod-w6` §6 P40). UI ref kit `pdf-export` PE06–PE15.

### Scope out

- P11 (150 %): D8, no interface size.
- Publish, Save website (P41); hidden-run toasts (P42b).

### Delta / Risk

- UI: rest (Options), interact (pick, reopen, reload), run, done, failed; the sheet's scroll is unchanged.
- Security: writes to `exports/` and the PDF tab go through today's `startPrint` / `openPrintedPdf`; e2e seam only
  under `VITE_TEST_FIXTURES`.
- Kit gap: `onOpen` takes no argument (PR body).
