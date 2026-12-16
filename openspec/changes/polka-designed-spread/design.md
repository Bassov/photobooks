## Decisions

1. `quiet.ts` owns what Arrange leaves alone: `takesPick(item)` (a photo-holding frame of this spread; text and a
   master's items take none) replaces `pickBoxes`' inline filter; `quietFrames` / `leftOutText` give the spread's
   own text frames whose painted text runs past its whole-line box. The `+` is drawn by the kit's `OnTable` `frames`
   prop (it renders `QuietOver`; `kitBook.ts` already opens `OnTable` and is not edited). No new tokens: the kit's
   parts carry theirs; `ui-review` before push.
2. Pick by the turned box: `PickBox` gains `angle`; `frameAt(boxes, x, y, aspect)` tests along the frame's own axes
   (`alongFrame`). The caption field keeps the level box.
3. `CropHost`'s pale hole for a turned frame is the turned rectangle's corners; level frames keep today's polygon.
4. Fixture `&designed=1` (`loadPainterFixture`): on `painter-spread-1` White mat, Hairline, a frame at 4°, a Title
   and a long Body on top, through public ops.

## Touch-set & Test Plan

| Path                                          |
| --------------------------------------------- |
| `src/polka/editor/spread/quiet.ts`            |
| `src/polka/editor/spread/quiet.test.ts`       |
| `src/polka/editor/spread/arrange.ts`          |
| `src/polka/editor/spread/arrange.test.ts`     |
| `src/polka/editor/spread/usePick.ts`          |
| `src/polka/editor/spread/SpreadHost.tsx`      |
| `src/polka/editor/spread/SpreadHost.test.tsx` |
| `src/polka/editor/spread/CropHost.tsx`        |
| `src/polka/editor/spread/CropHost.test.tsx`   |
| `src/testFixtures/loadPainterFixture.ts`      |
| `src/testFixtures/painterFixture.test.ts`     |
| `e2e/polka-designed-spread.spec.ts`           |
| `docs/roadmap/P5/polka-designed-spread.md`    |

Tests: unit per file above; e2e G1–G3 with pixels, and the empty case.
