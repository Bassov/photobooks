## Decisions

1. Colour from the address: `cover/photoTone.ts` `toneOf(src)` = `tone ?? dominant`, none off the host; no photo type changes (`book/demo` is L2's).
2. `CoverFace`: `Photo` is a `Picture`; ground on the face (A), `.pk-cover-plate` (B), `.pk-cover-top` (D); none on a bare place or the crop's span.
3. `EndpaperImage`: ground on `.pk-endphoto` (the clamped crop's box), so `FlatplanCell` is untouched.
4. `BookTile`: the eight files wait on `.pk-book-cover`'s `--table`. `EmptyBook`: `.pk-print-photo` inside the white margin holds the ground.
5. `Making`: tiles take the ground; the ghost copies the source's tone and `data-pic`.
6. `hold?: HoldRule` on `CoverScenario` / `StartScenario`; the demos wrap in `PictureHold`.
7. Tokens: `--table` only (via `groundOf`); the Designer Spec governs, `docs/design.md` unchanged; skill `ui-review` before push.

## Touch-set & Test Plan

| File                                                                     | Why         |
| ------------------------------------------------------------------------ | ----------- |
| `uikit/next/src/cover/photoTone.ts`                                      | 1           |
| `uikit/next/src/cover/photoTone.test.ts`                                 | unit        |
| `uikit/next/src/cover/CoverFace/CoverFace.tsx`                           | 2           |
| `uikit/next/src/cover/EndpaperPhoto/EndpaperPhoto.tsx`                   | 3           |
| `uikit/next/src/start/BookTile/BookTile.tsx`                             | 4           |
| `uikit/next/src/start/EmptyBook/EmptyBook.tsx`                           | 4           |
| `uikit/next/src/start/EmptyBook/EmptyBook.css`                           | 4           |
| `uikit/next/src/book/Making/Making.tsx`                                  | 5           |
| `uikit/next/src/cover/scenarios.ts`                                      | 6           |
| `uikit/next/src/cover/scenarios/cover-editor/54-cover-photo-arriving.ts` | 6           |
| `uikit/next/src/start/demo/state.ts`                                     | 6           |
| `uikit/next/src/start/scenarios/index.ts`                                | 6           |
| `uikit/next/src/start/demo/BooksDemo.tsx`                                | 6           |
| `uikit/next/src/start/scenarios/recents-home/19-cover-arriving.tsx`      | 6           |
| `e2e/kit-next-demo-wait-cover.spec.ts`                                   | checks 6, 3 |

- Reuse: L1's `Picture`, `PictureHold`, `groundOf`; `paintProbe.pixelsAt`.
- e2e: check 6 in pixels (front, Cover cell, Books tile); check 3 (first-frame opacity, reduced motion `0s`); existing cover / start / making specs, default fixture.
