## Implementation

- [ ] 1. `site/play.ts`: the wait, the line, the stops, Play on the end card from the cover, the held start
- [ ] 2. `site/fullscreen.ts`: the request / exit, the word, absence, at rest after 2000 ms, wake by move or key, Esc order
- [ ] 3. `site/reader.ts` + `reader.css`: four commands, the 1180 rule, the phone's count, keys and presses that stop Play
- [ ] 4. `site/reading.ts` + scenarios RD01–RD04, RD10, RD11, RD13; Play in RD12
- [ ] 5. `e2e/kit-next-shelf-play-full.spec.ts`; H4's two-command lines in `kit-next-shelf-reader.spec.ts`

## Manual test scenarios

1. `#/full/site-lightbox?scenario=Playing`: Pause held, line at 45 %; move the pointer, the next spread turns after the wait; press a key, Play returns.
2. `Full screen, at rest`: the spread alone; move the pointer, the bar and strip return and fade again after 2 s.
3. `Spread`: press Full screen, then Esc: the reader stays open; Esc again closes the book.
4. `Window 1024`: four icon commands, the title whole; `Phone`, `Phone, playing`: Play beside the counter.
