## Implementation

- [ ] 1. `coverOf` hands the known `titleFont` to the kit's `Cover` (`kitShape.ts`, unit test in `shelfData.test.ts`).
- [ ] 2. The kit engine marks the front with `data-title-font`; `engine.css` sets the three faces on the front title only.
- [ ] 3. e2e `polka-site-cover-title-font.spec.ts`: Preview and the published home, 4 designs × 3 fonts, plus a site without the value; the 60-character title stays inside the front.

## Manual test scenarios

1. The Cover screen and Preview side by side for Lora Italic, Lora and Inter (design B; the others are checked by the e2e).
