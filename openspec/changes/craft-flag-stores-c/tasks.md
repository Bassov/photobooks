## Implementation

- [x] 1. `editorToolStore.ts` onto `createFlagStore` (unit: `installEditorToolKeys.test.ts`, `EditorToolGroup.test.tsx`)
- [x] 2. `filmstripWindow.ts` onto `createFlagStore` (always-notify, reset drops subscribers; unit: `filmstripWindow.test.ts`)
- [x] 3. `leftPanelTabStore.ts` onto two helper stores with one subscribe (unit: `leftPanelTabStore.test.ts`)
- [x] 4. `editorGesture.ts`: depth counter over a helper `active` store (unit: `editorGesture.test.ts`)
- [x] 5. `liveGeometry.ts`: rAF coalescing over a helper `current` store (unit: `liveGeometry.test.ts`)
- [x] 6. `importProgressStore.ts` left out (design Decision 6); line counts before/after in the PR

## Manual test scenarios

N/A (no UI change; pure restructure).
