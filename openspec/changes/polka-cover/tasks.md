## Implementation

- [x] 1. Open the Cover door: `COVER_MODULES` + `kitCover.ts` lines for the face, set, bar and their rules; type-only kit fixes (`kitCover.test.ts`).
- [x] 2. `coverModel.ts` (book → kit `Cover`, `measureOf`) and `faces.ts` (three faces, `In this book`, `fontOps`) with unit tests.
- [x] 3. `useCoverPicture.ts`, `CoverFaceHost.tsx`, `CoverScreen.tsx`, `slots/Cover.tsx` (`CoverScreen.test.tsx`, `useCoverPicture.test.ts`).
- [x] 4. PlanHost's `cover` slot = `CoverFaceHost`, a click opens the Cover (`PlanHost.test.tsx`).
- [x] 5. `e2e/polka-cover.spec.ts`: V1–V7, V9 against `cover-editor` scenarios, paint checks for V1, V3, V9.

## Manual test scenarios

1. `?ui=polka&testLibrary`, whole book → click the Cover cell: back, spine, front and `Spine … mm for … pages`.
2. Open the Title font list: Lora Italic, Lora, Inter; no `Add a font file…`; pick Inter, Ctrl Z.
