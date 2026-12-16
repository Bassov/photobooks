## Implementation

- [x] 1. `panel/frameValues.ts` (+ test): picking, mm, ranges, `withMm`, angle, layer words, lock count, off rules.
- [x] 2. `panel/panel.css`: the kit `Inspector.css` rules the three panels draw.
- [x] 3. `panel/FramePanel.tsx` + `slots/Frame.tsx` (+ tests): X, Y, W, H, Angle, Style (off), Order, Lock.
- [x] 4. `panel/CaptionPanel.tsx` + `slots/Caption.tsx` (+ tests): one step per stay; none on an empty frame.
- [x] 5. `panel/SeveralPanel.tsx` + `slots/Several.tsx` (+ tests): Align, Distribute, Order, Lock with counts.
- [x] 6. `panel/testing/panelTestApi.ts`: the e2e pick seam; `slots/slots.test.ts` keeps Photo, Text, Spread.
- [x] 7. `e2e/polka-design-inspector.spec.ts`: I1 (four stills), I2, I5, I6.

## Manual test scenarios

1. `?ui=polka&testLibrary`, open pages 2–3, Design, pick the photo frame: Photo, Frame, Caption; X 20 + Enter moves
   the frame; Ctrl Z returns it; Lock turns the five fields off.
2. Pick three frames, lock one: Align on, Distribute off, `1 of 3 locked`.
