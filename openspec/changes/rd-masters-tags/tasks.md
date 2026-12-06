## Implementation

- [x] 1. `masters/demo/masters.ts`, `masters/demo/state.ts`, `MasterTagButton` at rest (8f3f8a53; TG01 look)
- [x] 2. `Flatplan` / `FlatplanCell` `mode="design"` (12 above, row gap 16, the tag last in `.pk-fp-end`, no inspector); `BookDemo` passes `mode` and `tags` (8f3f8a53; TG01 geometry, Arrange test)
- [x] 3. `masters/scenarios.ts`, TG01, `pages/rd-masters.ts` (four features, `built` = `hasScenarios`) (8f3f8a53; `kit-next-index` 4 features)
- [x] 4. `e2e/kit-next-masters-tags.spec.ts` (8f3f8a53, green; all `e2e/kit-next-*` green)

## Manual test scenarios

1. `/uikit/next/#/full/master-tag?scenario=Tags%20in%20the%20whole%20book`: tags at each spread's right end, `None` on 15–16, none on Cover / endpapers / back; switch to Arrange: no tags.

- OK (kit-only PR: `pnpm agent manual-qa` drives the product, not the kit) — scenario 1 walked by `e2e/kit-next-masters-tags.spec.ts` at 1440 × 900 (13 tags, geometry, colours, clipped-screenshot paint, Arrange switch) and `pnpm uikit:qa:quick` 63/63.
