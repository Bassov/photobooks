## Implementation

- [x] 1. Polka tray: `Allow access to <folder>` while Chrome asks again (`TrayHost`, kit `TrayNotice` door) — `TrayHost.test.tsx`, `polka-import-regrant.spec.ts`
- [x] 2. Polka tray: the folder check as `Checking photos` (`useTrayRun`) — `useTrayRun.test.ts`, `polka-import-regrant.spec.ts`
- [x] 3. Polka status line: the folder not kept (`status.ts`) — `status.test.ts`, `polka-import-root-persist.spec.ts`
- [x] 4. Polka specs for photo-id-reopen-rescan, image-derivatives, filmstrip-appledouble-skip, photo-orientation — `e2e/polka-import-reopen-rescan.spec.ts`, `e2e/polka-import-derivatives.spec.ts`, `e2e/polka-import-hidden-files.spec.ts`, `e2e/polka-import-orientation.spec.ts`
- [x] 5. `polka-missing-files`: the strip-scroll frame-budget gate of missing-assets-relink — `e2e/polka-missing-files.spec.ts`, bc83bc24

## Manual test scenarios

N/A (no interface change beyond the kit's TrayNotice and run row, covered by e2e; task Browser check: N/A).
