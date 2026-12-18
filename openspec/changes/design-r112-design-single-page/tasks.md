## Implementation

- [x] 1. `DesignHost`: the page's box and its side for a single page; `Paper` `alone`. (`DesignHost.test.tsx`, `Paper.test.tsx`; 6a3681af)
- [x] 2. `SelectLayer` carried copies at the pair's px per mm. (`SelectLayer.test.tsx` "a single page (M326)"; 6a3681af)
- [x] 3. Guides on the spread's own box (`guideList`, `useGuides`). (`guideList.test.ts`, `useGuides.test.ts`; 6a3681af)
- [x] 4. Kit `Layers` names a single page `Page N`. (`DesignHost.test.tsx`, e2e `Page 20` / `Page 1`; 6a3681af)
- [x] 5. Unit tests (`DesignHost.test.tsx`, guides) and e2e `polka-design-single-page.spec.ts`. (e2e 2 passed with `polka-table-fit` M322; 6a3681af)

## Manual test scenarios

1. A5 portrait book at 1440 × 900, Design on the last page: the page alone on the left half; pick a photo — its handles on its frame; drag it — it follows the pointer.
2. Same on page 1: the page alone on the right half.

OK: scenarios 1–2 by `e2e/polka-design-single-page.spec.ts` (paper box ±1 px, frame == handles ≤0.5 px, press inside / empty half, carry 60, 30 px); `pnpm agent manual-qa` waits for `editor-shell` and never reaches `?ui=polka`'s editor.
