# design-r96-sample-photos

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r96-sample-photos
Status: done

Round 96 M288 (Designer parity rd-prod-w3 p1 NOT PASS). Product `?ui=polka`, sample trip → `Fill empty frames` →
Design: after 20 s all 91 tray tiles are `img` with no `src` (`data-pic="wait"`), the Photo panel's thumb is the
empty `span.pk-insp-thumb`, a placed photo's frame on the page shows the waiting ground. Cause: the sample's asset
records carry no file identity (`byteSize` / `mtimeMs`; nothing of the sample is saved), so they have no
DerivedCache key and `ensureThumb` returns before any read or decode; no caller ever gets a thumb.

## Scope

- [ ] `src/polka/sample/sampleThumbs.ts` (new): after the sample opens, each photo's 640 px host file goes into the
      session's thumb store with no cache key (no OPFS write), four reads at a time in kit order; reads stop once
      the sample is no longer the open book.
- [ ] `src/polka/sample/openSampleBook.ts`: starts it once the session book is open.
- [ ] Unit: `sampleThumbs.test.ts`, `openSampleBook.test.ts` (M288: every photo gets its thumb, no cache key).
- [ ] e2e: `e2e/polka-sample-photos.spec.ts`.
- **Browser check:** the new e2e spec (Playwright, the Designer's steps with the host routed to the stand-ins).

## Done when

- Within 10 s of `Fill empty frames` every tray tile in view has a decoded `src` and paints its photo, the Photo
  panel thumb of a selected photo frame is an `img` that paints, and the placed frame on the page paints the photo
  (pixel checks).
- The sample still writes nothing (`openSampleBook.test.ts`, `e2e/polka-sample-book.spec.ts`).
