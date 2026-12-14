## Decisions

1. `book3d.ts`: `hasFile` starts as `() => true` (every file a `Photo.src` names exists); `knowFiles(fn)` sets `hasFile = fn`. `withSampleFiles` and the `sample/photos` import leave.
2. The sample's rule lives in `shelf/demo/books.ts` as `sampleFiles(url) = isSample(url) || <a kit 1600 file of the three books>`. `SiteMount` and `PreviewMount` call `knowFiles(sampleFiles)` in their mount effect. `books.ts` keeps one import-time `knowFiles(sampleFiles)` so the kit stages that build `Book3D` without a mount (`Poses`, `PoseStage`, `Gather`, `book/demo/SessionPreview`, all off this lane) ask what they ask today.
3. `photoUrl(photo, res)`: walk the ladder 160 · 640 · 1600 · 3840 outward from `res`, one step at a time, the larger before the smaller at each step; the first size `photo.src` holds wins; none → `""`. The 3840 check: the kit manifest's photos hold `{160, 640, 1600}` (32) or `{160, 640}` (94), the sample's all four; none lacks 1600 and has 3840, and no caller asks a size above 1600 by `photoUrl`, so every asked file stays the same.
4. `engine.css`: one `.pk-site` rule declares `--ps-face-sans/-serif/-mono` as `var(--font-ui/-book/-mono)`; the cover and spine `font-family` / `font` lines read them. No `.pk-site` descendant redefines the tokens, so computed values are unchanged.

## Touch-set & Test Plan

| path                                           | why                      |
| ---------------------------------------------- | ------------------------ |
| `uikit/src/shelf/site/book3d.ts`               | hasFile / knowFiles      |
| `uikit/src/shelf/site/book3d.test.ts`          | default rule, whole rule |
| `uikit/src/shelf/site/engine.ts`               | photoUrl ladder          |
| `uikit/src/shelf/site/engine.test.ts`          | photoUrl cases           |
| `uikit/src/shelf/site/engine.css`              | face vars                |
| `uikit/src/shelf/demo/books.ts`                | sampleFiles              |
| `uikit/src/shelf/demo/books.test.ts`           | sampleFiles cases        |
| `uikit/src/shelf/Site/SiteMount.tsx`           | rule on mount            |
| `uikit/src/shelf/PreviewBook/PreviewMount.tsx` | rule on mount            |

- Reuse: `isSample` (`sample/photos`), the existing `BIG` set.
- Tests: unit as above; e2e: the kit list in the item, unedited (`kit-next-demo-book-site` pins the 1600 / 3840 swaps).
