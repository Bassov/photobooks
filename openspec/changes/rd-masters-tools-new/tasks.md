## Implementation

- [x] 1. `MasterBar`: the Design bar of a master with the Frame tool off (28 %, `aria-disabled`, Tab stop, tooltip `Photo frames come from layouts`); `MasterSurface` uses it — e2e `ME03: the Frame tool off in its place…`, `ME03: F and a press keep the tool…` (61402583)
- [x] 2. `New master` opens the master just made (`TagDemo` `onNew` → `onEdit(…, true)`; `EditDemo` `made`) — e2e `New master in the whole book opens C at once…`
- [x] 3. The Name field picked (focus, select, the ink 16 % box 3 px past the text's box); typing replaces it; Esc ends typing first — e2e `ME05: a master just made…`, `ME05: Done untouched keeps Untitled; Esc first ends typing`; `kit-next-masters-inspector` Esc test green
- [x] 4. Scenarios ME03 `Frame tool under the pointer`, ME05 `New master` — `scenarios/parent-spreads/03-tools-new.ts`
- [x] 5. `e2e/kit-next-masters-tools-new.spec.ts` — 5 passed; `kit-next-masters-*`, `kit-next-pages`, `kit-next-index`, `kit-next-design-*` 237 passed; `uikit:qa:quick` 63 passed

## Manual test scenarios

1. `#/full/parent-spreads?scenario=Frame%20tool%20under%20the%20pointer`: the Frame icon faint, the tooltip above it; `F` keeps Select.
2. `#/full/parent-spreads?scenario=Master%20A`, `Done`, `New master`: master C opens, `Untitled` picked; type `Travel`, `Done`: C third, `not used yet`.

- OK (e2e, 1440 × 900): scenario 1 walked by `ME03` tests (hover, press, `F`, keyboard focus, paint of the icon); the agent manual-qa harness does not drive the kit (`#/full/…` kit routes), so the Playwright walk stands in.
- OK (e2e, 1440 × 900): scenario 2 walked by `New master in the whole book…` and `ME05` tests (picked paint, typing, Esc, `Done` C third).
