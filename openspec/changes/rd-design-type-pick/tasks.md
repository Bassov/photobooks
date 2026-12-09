## Implementation

- [x] 1. `typing.ts`: Shift Home / End keep `from`; `clipped` (Ctrl A C X V), `kept`; `wordAt`, `paragraphAt`, `indexAt`; unit tests (`typing.test.ts`, 34 passed; 662f9a88).
- [x] 2. `caretAt.ts`: `letterAt`, `placeAt` (662f9a88; e2e double click / drag under the frame).
- [x] 3. `DesignTable`: pointer capture on the words' press, click count from `mousedown`; `useTyping.click` drag / double / triple / Shift click, `picking`; Ctrl keys (662f9a88).
- [x] 4. `DesignDemo`, `MasterSurface`: hover null while picking; `FramePanel` `Insert` over a pick (662f9a88).
- [x] 5. `e2e/kit-next-design-type-pick.spec.ts`: §3 D29 list (7 passed; D26/D27/D28 and `kit-next-design-text` specs 46 passed).

## Manual test scenarios

1. `#/full/text-frames?scenario=Picked by a drag`, Esc, Enter; drag from `break` to `Waimea` → grounds under `break at` and `Waimea`, no hover line on `tall`.
2. Same frame: double click `February` → its ground; triple click → both shown lines grounded.
3. `Small frame, typing`: Ctrl A → one ground; Ctrl X, Ctrl V → the line back.

- OK 1–3: walked by `e2e/kit-next-design-type-pick.spec.ts` at 1440 × 900 (7 passed: grounds = `Range` rects, ground pixels ink 16 %, no `.pk-marquee`, no hover outline over `tall` / `hand-1` shown under the pointer by `elementsFromPoint`).
- Problem (harness): `pnpm agent manual-qa` drives the prod editor shell, not the kit; kit-only change, so `pnpm uikit:qa:quick` (63 passed, 0 failed) stands in.
