# rd-book-custom-bar

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-custom-bar
Status: done

## Scope

- [ ] rd-book-1 B22 (spec 2.1–2.4, scenarios 9, 10, 12) in the new kit's `#/demo` and `#/full/layouts-shuffle`: a spread whose frames were drawn or moved by hand in Design is `Custom` (`book/demo/custom.ts`: the id ends `~designed` and the frames differ from the base layout, or a `made.layers[].box` differs by more than 0.5 mm; turn, style, order and text do not count). The Arrange bar shows a pressed `Custom, N frames` tile first (85 × 32, radius 3, `aria-label` and kit tooltip 14 px above, no native `title`, no lift under the pointer), then two layouts that suit the photograph count; Shuffle is off only when none suits. Taking a layout relays the frames (text and master items stay) and shows the toast `Pages X–Y use <layout>. The arrangement you made is gone` (`… use a contact sheet. …` for a contact sheet) 12 px above the bar with `Undo`, which brings every frame and photograph back; a spread that is not Custom gets no toast. Unit test: `uikit/next/src/book/demo/custom.test.ts`.
- **Browser check:** `e2e/kit-next-book-custom.spec.ts` at 1440×900: `Custom arrangement` (three thumbs, the first pressed with 10 blocks, tooltip 14 px above, `transform: none`), `Custom, a layout taken` / press `Hero + grid` (five frames, toast text and position, `Undo` → ten frames), `Custom, no layout suits` (one thumb, Shuffle disabled), and `#/demo` hand-off 4.6 (draw frames in Design → Custom tile pressed, take a layout → toast, Undo → frames back), with no console error.
