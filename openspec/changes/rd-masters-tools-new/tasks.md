## Implementation

- [ ] 1. `MasterBar`: the Design bar of a master with the Frame tool off (28 %, `aria-disabled`, Tab stop, tooltip `Photo frames come from layouts`); `MasterSurface` uses it
- [ ] 2. `New master` opens the master just made (`TagDemo` `onNew` → `onEdit(…, true)`; `EditDemo` `made`)
- [ ] 3. The Name field picked (focus, select, the ink 16 % box 3 px past the text's box); typing replaces it; Esc ends typing first
- [ ] 4. Scenarios ME03 `Frame tool under the pointer`, ME05 `New master`
- [ ] 5. `e2e/kit-next-masters-tools-new.spec.ts`

## Manual test scenarios

1. `#/full/parent-spreads?scenario=Frame%20tool%20under%20the%20pointer`: the Frame icon faint, the tooltip above it; `F` keeps Select.
2. `#/full/parent-spreads?scenario=Master%20A`, `Done`, `New master`: master C opens, `Untitled` picked; type `Travel`, `Done`: C third, `not used yet`.
