## Decisions

1. Slot boxes come from the existing helpers: catalog ids → `generateTemplateFrames(id, book, index, spread)` (the rects `applyTemplate` lays), saved ids → `customLayoutRects` over the `SavedTemplate` slots, which must match the spread's page count. No new layout→mm math.
2. Own photo frames = `spread.frames` without text frames, paired with slots by index (as `rebindFrames` does). Parent (master) frames and overrides are not the spread's own frames.
3. Each side (left, top, right = x + width, bottom = y + height) compares as `|Δ| > 0.5 + 2^-20` mm: the epsilon absorbs float sums so exactly 0.5 mm reads as the layout.
4. No `templateId` = zero slots (custom iff it holds a photo frame). A saved id missing from `saved` (or `saved` omitted) or an unknown id reads custom (P16b's rule). Unknown spread → false.
5. Re-export from `src/core/index.ts`; `knip.json` untouched.

## Touch-set & Test Plan

| Path                                     | Why                |
| ---------------------------------------- | ------------------ |
| `src/core/templates/customState.ts`      | new `isCustom`     |
| `src/core/templates/customState.test.ts` | unit tests         |
| `src/core/index.ts`                      | one re-export line |
| `docs/roadmap/P5/polka-custom-state.md`  | item scope         |

- Tests (unit): each side at 0.49 / 0.5 / 0.51 mm, frame count differs, back on layout, no layout (empty / with photo), saved layout found / missing / other page count, text frames ignored, unknown spread. No e2e (no UI).
