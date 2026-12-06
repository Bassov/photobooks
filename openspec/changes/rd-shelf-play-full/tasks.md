## Implementation

- [x] 1. `site/play.ts`: the wait, the line, the stops, Play on the end card from the cover, the held start (e2e RD02 ×2, RD13; a32ffcf9)
- [x] 2. `site/fullscreen.ts`: the request / exit, the word, absence, at rest after 2000 ms, wake by move or key, Esc order (e2e RD01, RD03, RD04, RD10; a32ffcf9)
- [x] 3. `site/reader.ts` + `reader.css`: four commands, the 1180 rule, the phone's count, keys and presses that stop Play (e2e RD01, RD11, RD12; a32ffcf9)
- [x] 4. `site/reading.ts` + scenarios RD01–RD04, RD10, RD11, RD13; Play in RD12 (a32ffcf9)
- [x] 5. `e2e/kit-next-shelf-play-full.spec.ts`; H4's two-command lines in `kit-next-shelf-reader.spec.ts` (51 passed with the shelf and pages specs)

## Manual test scenarios

1. `#/full/site-lightbox?scenario=Playing`: Pause held, line at 45 %; move the pointer, the next spread turns after the wait; press a key, Play returns.
2. `Full screen, at rest`: the spread alone; move the pointer, the bar and strip return and fade again after 2 s.
3. `Spread`: press Full screen, then Esc: the reader stays open; Esc again closes the book.
4. `Window 1024`: four icon commands, the title whole; `Phone`, `Phone, playing`: Play beside the counter.

Results (kit-only change: the agent manual-qa drives the product editor, not the kit; walked with Playwright on the kit's `#/full` pages plus the e2e above):

- OK 1: `Playing` at 1440 × 900: Pause 90 wide on white 16 %, the line under the ringed picture; after the move `9–10 / 16`; `x` gives Play back (RD02).
- OK 2: `Full screen, at rest`: bar and strip opacity 0, no paint over the room, a press where Play stood reaches the book; a move brings them back (RD04).
- OK 3: real full screen of `.pk-site` from the press and back; in the shown state Esc leaves full screen, the next Esc closes the book (RD01, RD03).
- OK 4: `Window 1024`: four 40 × 38 icons with `title`, `Shelf` worded, title centred and whole; phone: Play 40 × 36 at 152, the count group 86 × 20 (RD11, RD12, RD13).
- ui-review: no findings. Site tokens only; names on every icon command; focus ring of the reader; reduced motion keeps the line filling.
