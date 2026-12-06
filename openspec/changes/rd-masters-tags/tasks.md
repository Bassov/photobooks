## Implementation

- [ ] 1. `masters/demo/masters.ts`, `masters/demo/state.ts`, `MasterTagButton` at rest
- [ ] 2. `Flatplan` / `FlatplanCell` `mode="design"` (12 above, row gap 16, the tag last in `.pk-fp-end`, no inspector); `BookDemo` passes `mode` and `tags`
- [ ] 3. `masters/scenarios.ts`, TG01, `pages/rd-masters.ts` (four features, `built` = `hasScenarios`)
- [ ] 4. `e2e/kit-next-masters-tags.spec.ts`

## Manual test scenarios

1. `/uikit/next/#/full/master-tag?scenario=Tags%20in%20the%20whole%20book`: tags at each spread's right end, `None` on 15–16, none on Cover / endpapers / back; switch to Arrange: no tags.
