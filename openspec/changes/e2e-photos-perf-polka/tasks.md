## Implementation

- [x] 1. `e2e/fixtures/polkaPhotoPipeline.ts`: OPFS folders of generated photos, tray fling probe, thumb stats, derived-thumb count. Evidence: used by `e2e/polka-thumbs.spec.ts`, `e2e/polka-photo-tiers.spec.ts` and the three other specs below.
- [x] 2. `e2e/polka-import-perf.spec.ts`: first folder import with a 24 MP photo, LoAF window from the old `import-folder-loaf`. Evidence: functional test green; perf test an expected failure (Gap: 42 / 89 ms app frames).
- [x] 3. `e2e/polka-thumbs.spec.ts`: background thumbs, bulk read-back after reload, hot cache fling, warm-slice fling, tail tiles upright. Evidence: functional tests green; hot-cache perf green; background-warm / bulk-hydrate / warm-slice perf expected failures (Gap: tray re-render per publish).
- [x] 4. `e2e/polka-thumbs-fling.spec.ts`: every stopped tile gets its thumb after a fling during and after the import. Evidence: both expected failures (Gap: 9–30 stuck tiles in view).
- [x] 5. `e2e/polka-photo-tiers.spec.ts`: DPR 2 / DPR 1 tier, 24 MP real size after reload, no revoked blob URL after swap + reload. Evidence: all green; each red under its break (PR body).
- [x] 6. `e2e/polka-import-errors.spec.ts`: TIFF, corrupt WebP, corrupt JPEG named in `Files not added`. Evidence: all green; red with the not-added list dropped.
- [x] 7. `src/polka/editor/tray/TrayHost.tsx` + `stripScroll.ts`: the warm lane on Polka and strip-scroll quiet. Evidence: `TrayHost.test.tsx` new test; background-warm twin red without the lane (120 of 200 stored); bulk-hydrate LoAF entries 352 → 6.

## Manual test scenarios

N/A (no interface change; e2e specs and a tray thumb-pipeline fix only).
