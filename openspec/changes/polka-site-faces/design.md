## Decisions

1. `faceOf.ts` (no React): the kit's `FaceOf` by shape, a pure `pageOf(data, view, side)`, the face element and its
   life. `PageFace.tsx`, a lazy chunk: one `createRoot` per face around `SiteSlide`'s `PageFace` (`flushSync`), then
   `arrive` on every `<img>` (ground = its parent, colour = its own background or `entry.paper`).
2. The page is drawn at `pw = res` px (`sizes` = the frame's share of it), scaled to the paper by a `ResizeObserver`.
3. All pages and the strip build every view at once (`reader.ts` `buildGrid`, `buildStrip`): a face mounts when an
   `IntersectionObserver` (50 % vertical margin, about one row) first sees it, at once without one. `dispose`
   disconnects, cancels a pending mount, unmounts.
4. Single first/last page: the other side is an `entry.endpaper` colour face when `book.settings.endpapers.enabled`,
   else `null` (the paper).
5. The PR body answers how many faces the reader and All pages hold and where they are dropped.

## Touch-set & Test Plan

| File                              | Why                                                                     |
| --------------------------------- | ----------------------------------------------------------------------- |
| `src/shelf/faces/faceOf.ts`       | view mapping, face element, lazy mount, dispose                         |
| `src/shelf/faces/PageFace.tsx`    | React root around `PageFace`, `arrive`                                  |
| `src/shelf/faces/faceOf.test.tsx` | F1, F3, mapping, single pages, dispose                                  |
| `knip.json`                       | gate config: one entry, unused in production until P48a (none loosened) |

- Reuse: `PageFace`, `spreadSide`, `arrive`, `bookInput`. Tests: unit (happy-dom), no e2e.
