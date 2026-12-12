# demo-book-clean

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item demo-book-clean
Status: done

Item B11 (last) of stage `rd-demo-book` (Designer Spec `rd-demo-book` §2, §5 check 8, §6). Kit only, new tree
(`uikit/next/src`, `uikit/next/public`). Lands the stacked train B2–B10 and the talk branch (#1049 #1056 #1051 #1052
#1055 #1053 #1057 #1060 #1048 #1054).

## Scope

- [ ] The train branches B2–B10 and `demo-talk` are merged into this branch; the merged tree typechecks.
- [ ] The components page takes its sample photographs from `<src>/sample/` (01, 02, 03, 04, 07, 08, 11, 12, 15, 16);
      `#/credits` has the `Thailand, summer 2026` row (the author, 91, Not licensed for reuse, loaded from the sample
      host) in place of the `salt-water` row.
- [ ] Spec §2 files removed: `<public>/tiles/`, `<public>/shelf/salt-water/`, `covers/salt-water.webp`,
      `start/prints/salt-water-*.webp`, `photo-bar/salt-water-*.webp`, `start/covers/my.jpg`, with their
      `CREDITS.md` rows; the `salt-water` series leaves the shelf's library (the hundred's beach books read the sample).
- [ ] Check 8: `salt-water` / `oahu` (any case) is absent from `<src>`, `<public>` and `e2e/kit-next-*`, except
      comments citing Studio sources (`e2e/kit-next-demo-book-clean.spec.ts`).
- [ ] The Layouts sheet's `Background` swatch sets the spread's ground in `#/demo`, also on a spread with its own
      ground; a pixel check on one such spread.
- [ ] Pre-talk findings checked: Preview's 3D book and the site wear picture 91 and the Thailand line and credit;
      `#/screen/shelf` shows the Thailand book in hand.
- [ ] The nine index shots retaken with the Thailand photographs from the real host.
- **Browser check:** `#/demo` Layouts sheet swatch on pages 107–108; `#/screen/shelf`; `#/credits`; `#/components`.

## Done when

- Check 8 green; the §2 files gone; nine shots retaken; swatch paint check green; the three findings checked.
- Typecheck, kit unit tests and `uikit:qa:quick` green locally; CI `integration` green.
