# demo-wait-core

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item demo-wait-core
Status: done

Item L1 of stage `rd-demo-book-1` (Designer Spec `shared/design/rd-demo-book-1/spec.md`, hand-off `rd-demo-book-1.md`; addendum to `rd-demo-book`). Kit only, new tree (`uikit/next/src`); shows nothing: the core under a picture's loading state, consumed by L2–L6.

## Scope

- [x] `tone` (Spec 1): `uikit/scripts/demo-book-data.mjs` carries `tone` right after `dominant` and fails on a photo with none; `thailand.data.ts` generated again (diff adds only `tone`, its type field and the source's sha256); `SamplePhoto` gains `tone?: string`
- [x] `uikit/next/src/core/arrival.ts` (Spec 2.1, plain TS, no imports): `note`, `stateOf`, `subscribe`, `failedCount`, `round`, `under`, `retry` (also on `online`), `fades`, the hold rule
- [x] `uikit/next/src/ui/Picture/` (Spec 2.2–2.3): `Picture` (`data-pic` `wait` / `there` / `failed`, `data-still`, the under picture, `data-force="mid"`), `PictureHold`, `groundOf`; used by no place yet
- [x] Fixtures (Spec 6): `e2e/fixtures/coverage.ts` sets `window.__pkStillPictures = true` in kit specs unless `test.use({ pictureFade: true })`; `photoNet` (`hold` / `release` / `fail` / `ok`, `match(id, width)`) from `e2e/fixtures/samplePhotos.ts`
- [x] Unit tests: `core/arrival.test.ts` (`under`, `retry`, failed count), `ui/Picture/Picture.test.ts` (three states, no fade when there, the under picture comes and goes)
- **Browser check:** none of its own (shows nothing); existing kit specs that read pixels stay unchanged under the fixture default

## Done when

- Every `PHOTOS` entry has `tone`; the generator and data diffs only add `tone`
- arrival + Picture unit tests green; typecheck green; existing kit e2e unchanged
