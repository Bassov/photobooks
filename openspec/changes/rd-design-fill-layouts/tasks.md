## Implementation

- [ ] 1. `fill.ts` + `useFill.ts`: the book's empty frames, the fill, its sentence and off reason; one step of Undo; the toast with `Undo`
- [ ] 2. `Tray` `fill` prop: `aria-disabled` off state with its tooltip, standing at the start when `tipped`
- [ ] 3. `layouts.ts` + `useLayoutKeys.ts`: Design's five layouts on pages 7–8, `Shift [` / `Shift ]`, the line for 2.5 s, the frames' motion
- [ ] 4. `DesignDemo` / `state.ts` wiring (`fill`, `emptied`, `fillTip`, `layout`, `stepped`)
- [ ] 5. Scenarios PD06–PD09 and the `photos-in-design` notes
- [ ] 6. `e2e/kit-next-design-fill-layouts.spec.ts`

## Manual test scenarios

1. `#/full/photos-in-design?scenario=Photos%20shown`: `Fill empty frames` → toast `1 photo placed in the empty frame on page 8` with `Undo`; the button off with `No empty frames in the book`; `Undo` empties the frame.
2. `Fill, frames left over`: toast `4 photos placed. 2 frames are still empty`; `Fill off` tooltip.
3. `A layout by key`: `Shift [` / `Shift ]` move the frames and name the layout for 2.5 s.
