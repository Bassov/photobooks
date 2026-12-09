## Implementation

- [ ] 1. `typing.ts`: Shift Home / End keep `from`; `clipped` (Ctrl A C X V), `kept`; `wordAt`, `paragraphAt`, `indexAt`; unit tests.
- [ ] 2. `caretAt.ts`: `letterAt`, `placeAt`.
- [ ] 3. `DesignTable`: pointer capture on the words' press, click count from `mousedown`; `useTyping.click` drag / double / triple / Shift click, `picking`; Ctrl keys.
- [ ] 4. `DesignDemo`, `MasterSurface`: hover null while picking; `FramePanel` `Insert` over a pick.
- [ ] 5. `e2e/kit-next-design-type-pick.spec.ts`: §3 D29 list.

## Manual test scenarios

1. `#/full/text-frames?scenario=Picked by a drag`, Esc, Enter; drag from `break` to `Waimea` → grounds under `break at` and `Waimea`, no hover line on `tall`.
2. Same frame: double click `February` → its ground; triple click → both shown lines grounded.
3. `Small frame, typing`: Ctrl A → one ground; Ctrl X, Ctrl V → the line back.
