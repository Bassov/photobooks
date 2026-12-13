## Implementation

- [x] 1. `bookSettingsSelection.ts` and `endpaperSelection.ts` on `createFlagStore` (00af9a1f; `bookSettingsSelection.test.ts`)
- [x] 2. `coverSelection.ts` on `createFlagStore`, clearing Book settings / endpaper before set (00af9a1f; `coverSelection.test.ts`)
- [x] 3. `templatePreview.ts` on `createFlagStore` with the field `equals` (00af9a1f; `TemplatePreviewOverlay.test.tsx`)
- [x] 4. `cropMode.ts` on `createFlagStore` with the target `equals`; function exports and book-store exit kept (00af9a1f; `cropMode.test.ts`, `e2e/crop-in-frame.spec.ts`)
- [x] 5. `galleryRemoveRequest.ts` on `createFlagStore` with always-notify `equals` (00af9a1f; `galleryRemoveRequest.test.ts`)

## Manual test scenarios

N/A (no UI or behaviour change; existing e2e specs cover the flows).
