## Implementation

- [x] 1. `coverOf` hands the known `titleFont` to the kit's `Cover` (`kitShape.ts`, unit test in `shelfData.test.ts`). (3cee7b33)
- [x] 2. The kit engine marks the front with `data-title-font`; `engine.css` sets the three faces on the front title only. (3cee7b33)
- [x] 3. e2e `polka-site-cover-title-font.spec.ts`: Preview and the published home, 4 designs × 3 fonts, plus a site without the value; the 60-character title stays inside the front. (3cee7b33; fails on main's sources with the design's own face)

## Manual test scenarios

1. The Cover screen and Preview side by side for Lora Italic, Lora and Inter, picked in the Title font list, with the 60-character title, designs "Cloth with a photo" and "Photo with a title band". Seen: Preview draws the front title in the same face as the Cover screen for each font (Lora italic, Lora upright, Inter); the title stays inside the front; the spine is unchanged. Screenshot: `.cache/agent/walk-title-font.png` (scratch Playwright walk).
