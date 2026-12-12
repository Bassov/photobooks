# demo-wait-site

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item demo-wait-site
Status: done

Item L5 of stage `rd-demo-book-1` (Designer Spec `shared/design/rd-demo-book-1/spec.md` §5, §8 check 9, §9 L5; hand-off `rd-demo-book-1.md` 4.7; addendum to `rd-demo-book`). Kit only, new tree (`uikit/next/src`), lane `shelf/`: the site, the reader and the closed book hold a picture's colour until the picture arrives, on L1's `core/arrival.ts`.

## Scope

- [x] `shelf/site/arrive.ts` (Spec 5, plain DOM, imports `core/arrival.ts` only): `arrive(img, …)` sets the place's ground (`tone ?? dominant`), the picture's three states (`data-pic` `wait` / `there` / `failed`, 240 ms fade, none under reduced motion, `__pkStillPictures` or for a picture already there), the under picture (2.2), and notes the address
- [x] `shelf/site/engine.ts`: the site's `Photo` gains `tone?` (and a demo's `late?`); `slotEl` and the cover's `img` use `arrive`; with a colour a failed picture keeps it (no `is-empty`, design B's plate stays); with none the empty-frame look stays (rd-shelf 4.6). The cover's ground is the photograph's area; the title is drawn at once
- [x] The sample book's site photos carry `tone` (`shelf/demo/books.ts`); `Site` gains `late` beside `lost` (and `lateAfter` for the strip's pictures past a view)
- [x] The reader asks a failed picture again when it lands on its view; next / previous turns never wait for a picture; the far jump keeps its 900 ms, the shelf its 1400 ms; `upgrade` stays a swap after `decode()`
- [x] Scenarios `site-lightbox`: `A photo arriving` (new: this book at 7–8, 06 late, the strip's pictures past 9–10 late); `A photo that did not load` (RD15) now keeps `dominant` in its frame
- [x] Specs: `e2e/kit-next-demo-wait-site.spec.ts` (check 9 with paint); `kit-next-shelf-one-empty.spec.ts` RD15, `kit-next-demo-site.spec.ts`, `kit-next-paper-site.spec.ts` updated where they pin a lost photo
- **Browser check:** `#/full/site-lightbox?scenario=A photo arriving` (06's frame in its tone, the turn at once) and `A photo that did not load` (its frame in `dominant`, no line); Preview's closed book with 91 held: the front in `rgb(30, 37, 38)` with the title

## Done when

- Check 9 (Spec 8) green with paint: the reader at 7–8 with 06 held shows its tone and the turn takes no longer than with the picture there (both measured); RD15 keeps `dominant`, no `is-empty`; a picture with no colour still gets `is-empty`; the closed book in Preview and Finish (Gather's `Book3D`) with 91 held: front area `rgb(30, 37, 38)` with the title
- The three site specs list each changed line in the PR; `kit-next-book-paper.spec.ts` untouched (L2)
- Unit tests for `arrive.ts` and the engine's failed / no-colour paths green; typecheck green
