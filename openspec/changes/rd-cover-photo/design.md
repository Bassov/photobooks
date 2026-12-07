## Decisions

1. `CoverPhoto` is a layer beside `.pk-cover` in the front face's box, so the ring outside the edge is not clipped. `CoverFace` renders it from a `CoverPhotoContext` slot, front only; only the Cover screen provides it (cells and the bar's designs never get it; `CoverSet` untouched).
2. `Cover.crop?` reuses the book's `Crop` and `clampCrop`; no crop draws today's DOM.
3. Photo steps (zoom, move, rotate, replace, remove) join the cover's one history in `demo/text.ts`; the toast's `Undo` is that history's undo.
4. Light marks by `lightOn(cover.colour)` on _Cloth with a photo_ only, worked out at each draw (rd-cover-2 4.10.1, 4.10.3).
5. Let go: Esc, a pointer down on the back, the spine or the table; bar picks keep the selection.
6. Tokens: `--ink`, `--on-ink`, `--r-paper`; primitives `PhotoBar`, `ToastQueue`, `Tray`. Skill `ui-review` before push.

## Touch-set & Test Plan

| File                                                            | Why                         |
| --------------------------------------------------------------- | --------------------------- |
| `uikit/next/src/cover/CoverPhoto/CoverPhoto.tsx`                | new component               |
| `uikit/next/src/cover/CoverPhoto/CoverPhoto.css`                | ring, pair                  |
| `uikit/next/src/cover/CoverPhoto/useCoverPhoto.ts`              | selection and photo actions |
| `uikit/next/src/cover/CoverPhoto/slot.ts`                       | `CoverPhotoSlot` context    |
| `uikit/next/src/cover/CoverFace/CoverFace.tsx`                  | slot, crop drawing          |
| `uikit/next/src/cover/CoverFace/CoverFace.css`                  | crop wrapper                |
| `uikit/next/src/frame/PhotoBar/PhotoBar.tsx`                    | `caption`, `edge`           |
| `uikit/next/src/frame/PhotoBar/PhotoBar.css`                    | edge rule                   |
| `uikit/next/src/cover/demo/cover.ts`                            | `crop`                      |
| `uikit/next/src/cover/demo/text.ts`                             | photo steps, undo           |
| `uikit/next/src/cover/demo/CoverDemo.tsx`                       | wiring, start, Replace      |
| `uikit/next/src/cover/scenarios/cover-editor/05-cover-photo.ts` | CV05–CV07, CV46             |
| `e2e/kit-next-cover-photo.spec.ts`                              | checks                      |

Tests: e2e only (kit demo): empty (bare after Remove), happy (CV05 ring and bar box), interact (Zoom, drag, Rotate, Replace, Del, Undo), dark CV46, one clipped-screenshot paint check; existing cover, frame and book specs as regression.
