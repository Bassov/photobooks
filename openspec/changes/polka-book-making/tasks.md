## Implementation

- [x] 1. `making/makingModel.ts` + unit tests: show store and phases, photos, sort cells, flight plan, placing, toast
      (`makingModel.test.ts`, 63e8ceb1).
- [x] 2. `making/MakingHost.tsx`, `making/making.css`, `slots/Making.tsx`: the kit's `Making`, status line, `Skip`,
      reduced motion, closing toast; `making/testing/makingTestApi.ts` seam (`MakingHost.test.tsx`, 63e8ceb1).
- [x] 3. `tray/TrayHost.tsx`: `placing` and the toast's `Show` (`useTrayMaking`, 63e8ceb1).
- [x] 4. `e2e/polka-book-making.spec.ts`: K1–K5 (5 passed locally).

## Manual test scenarios

1. Make a book from a folder of 12 photos: they land on the table as read, sort, fly into the whole book; toast.
2. Press a key (Skip) while it reads: the whole book stands at once; the tray keeps counting.

manual-qa: problem (harness) — both scenarios "expected editor-shell visible / observed missing": the harness waits
for the old editor shell, the polka editor has none. Covered instead by `e2e/polka-book-making.spec.ts` K2 (phases,
rects, tile paint) and K3 (Skip, whole book paint), 5/5 passed.

ui-review: pass — kit parts only (`Making`, `StatusLine`, `Tray` `placing`, toasts), no new tokens; reduced motion is
the kit's cross-fade (K4); Skip by any key (keyboard path). [low] bar `Skip` button not shown — `frame/Bar.tsx` held
by #1250, follow-up.
