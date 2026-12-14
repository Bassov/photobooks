## Decisions

1. `book3d.ts`: `hasFile` starts as `() => true` (every file a `Photo.src` names exists); `knowFiles(fn)` sets `hasFile = fn`. `withSampleFiles` and the `sample/photos` import leave.
2. `shelf/demo/books.ts` `sampleFiles(url) = isSample(url) || <a kit 1600 file of the three books>`, reusing `BIG`. `SiteMount` and `PreviewMount` call `knowFiles(sampleFiles)` on mount. `books.ts` keeps its import-time `knowFiles(sampleFiles)`: off-lane stages (`book/demo/SessionPreview`) draw the object without a mount and must ask what they ask today; `books.test.ts` covers the rule.
3. `photoUrl(photo, res)`: walk 160 · 640 · 1600 · 3840 outward from `res`, the larger before the smaller at each step; first size `photo.src` holds wins; none → `""`. Kit photos hold `{160, 640, 1600}` or `{160, 640}`, the sample all four; no caller asks above 1600 by `photoUrl`; every asked file stays the same.
4. `engine.css`: one `.pk-site` rule declares `--ps-face-sans/-serif/-mono` as `var(--font-ui/-book/-mono)`; cover and spine type read them. No `.pk-site` descendant redefines the tokens: computed values unchanged.

## Touch-set & Test Plan

| path                                           | why         |
| ---------------------------------------------- | ----------- |
| `uikit/src/shelf/site/book3d.ts`               | rule        |
| `uikit/src/shelf/site/book3d.test.ts`          | rule        |
| `uikit/src/shelf/site/engine.ts`               | photoUrl    |
| `uikit/src/shelf/site/engine.test.ts`          | photoUrl    |
| `uikit/src/shelf/site/engine.css`              | face vars   |
| `uikit/src/shelf/demo/books.ts`                | sampleFiles |
| `uikit/src/shelf/demo/books.test.ts`           | sampleFiles |
| `uikit/src/shelf/Site/SiteMount.tsx`           | on mount    |
| `uikit/src/shelf/PreviewBook/PreviewMount.tsx` | on mount    |

- Tests: unit as above; e2e: the item's kit list, unedited (`kit-next-demo-book-site` pins the 1600 / 3840 swaps).
