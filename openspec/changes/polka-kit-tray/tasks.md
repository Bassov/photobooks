## Implementation

- [x] 1. `core/win.ts` moved from `kit/win.ts` (with its test); `kit/win.ts` re-exports it. (`core/win.test.ts`)
- [x] 2. `TrayPhoto.tone?`; `SAMPLE_PHOTOS` carry `tone`; `Tray` reads `photo.tone`. (`Tray.test.ts`,
      `sampleBook.test.ts`)
- [x] 3. `Tray` `bounds?: () => DOMRect` (default the window) for the handle's default height. (`Tray.test.ts`)
- [x] 4. `trayFolder.ts` takes the folder as an argument; `TrayFolder` passes it. (`trayFolder.test.ts`)
- [x] 5. Unit tests: tone / no tone, `bounds`, the folder argument. (c21ddfa4)

## Manual test scenarios

N/A: no pixel or behaviour change; the kit's tray e2e specs pass unedited (66 tests, 8 specs).
