## Implementation

- [ ] 1. `core/win.ts` moved from `kit/win.ts` (with its test); `kit/win.ts` re-exports it.
- [ ] 2. `TrayPhoto.tone?`; `SAMPLE_PHOTOS` carry `tone`; `Tray` reads `photo.tone`.
- [ ] 3. `Tray` `bounds?: () => DOMRect` (default the window) for the handle's default height.
- [ ] 4. `trayFolder.ts` takes the folder as an argument; `TrayFolder` passes it.
- [ ] 5. Unit tests: tone / no tone, `bounds`, the folder argument.

## Manual test scenarios

N/A: no pixel or behaviour change; the kit's tray e2e specs pass unedited.
