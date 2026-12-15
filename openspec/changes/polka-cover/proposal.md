## Proposal

Roadmap: `docs/roadmap/P5/polka-cover.md` (Designer Spec `rd-prod-w5` §5 P34a; UI ref `uikit#/feature/cover-editor`).

### Scope out

- Texts typed in place (P34b), the photo's selection, crop and drop (P34d), designs and colours (P35b), the pager's sequence (P36b), font files (P38c).
- The `cover` line of `src/polka/finish/shows.ts` (the next cover item's); V8 (D8: the new tree has one size).

### Delta / Risk

- Door widened: `kitCover.ts` opens `CoverFaceView`, `CoverSetView`, `CoverBarView` and their rules; type-only kit fixes (`| undefined`, spread props), `cm` of `cover/settings` re-exported from `cover/shop` (same function). No class, CSS or size edit.
- UI observables locked by e2e: happy (V1 rects, note), empty (V3 no photo, V9 bare cell), interact (V4 font pick + Ctrl Z). No scrollport.
