## Implementation

- [x] 1. `fill.ts` + `useFill.ts`: the book's empty frames, the fill, its sentence and off reason; one step of Undo; the toast with `Undo` — e2e `kit-next-design-fill-layouts` PD06, PD07, "four empty frames", "Photos shown" (Ctrl Z)
- [x] 2. `Tray` `fill` prop: `aria-disabled` off state with its tooltip, standing at the start when `tipped` — e2e PD06/PD07 `expectOff`, PD08
- [x] 3. `layouts.ts` + `useLayoutKeys.ts`: Design's five layouts on pages 7–8, `Shift [` / `Shift ]`, the line for 2.5 s, the frames' motion — e2e PD09, PD08 (only one fits)
- [x] 4. `DesignDemo` / `state.ts` wiring (`fill`, `emptied`, `fillTip`, `layout`, `stepped`) — commit 79d22abb
- [x] 5. Scenarios PD06–PD09 and the `photos-in-design` notes — `06-fill.ts`, `pages/rd-design.ts`; `kit-next-index` / `kit-next-pages` green
- [x] 6. `e2e/kit-next-design-fill-layouts.spec.ts` — 7 passed; related kit specs 254 passed; `uikit:qa:quick` 63 passed

## Manual test scenarios

1. `#/full/photos-in-design?scenario=Photos%20shown`: `Fill empty frames` → toast `1 photo placed in the empty frame on page 8` with `Undo`; the button off with `No empty frames in the book`; `Undo` empties the frame.
2. `Fill, frames left over`: toast `4 photos placed. 2 frames are still empty`; `Fill off` tooltip.
3. `A layout by key`: `Shift [` / `Shift ]` move the frames and name the layout for 2.5 s.

- OK (kit-only: agent manual-qa drives the prod editor, not the kit) — scenarios 1–3 walked by the Playwright spec `e2e/kit-next-design-fill-layouts.spec.ts` at 1440 × 900 (7 passed) and `pnpm uikit:qa:quick` (63 passed).
