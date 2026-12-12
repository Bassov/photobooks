# demo-wait-cover-start

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item demo-wait-cover-start
Status: done

Item L3 of stage `rd-demo-book-1` (Designer Spec `shared/design/rd-demo-book-1/spec.md` §3, §7, §8 check 6, §9 L3; hand-off `rd-demo-book-1.md`; addendum to `rd-demo-book`). Kit only, new tree (`uikit/next/src`), beside L2 and L5. Uses L1's `core/arrival.ts`, `ui/Picture/` and the fixtures as they are.

## Scope

- [ ] Places (Spec 3): `cover/CoverFace` (ground on the face for _Photo all over_, the plate for _Cloth with a photo_, the photograph's area for _Photo with a title band_; never the crop's span), `cover/EndpaperPhoto`, `start/BookTile` (the eight files wait on the table), `start/EmptyBook` (the print's photo inside its white margin), `book/Making/Making.tsx` (tiles; the print in flight copies its source's ground and state); each picture is a `Picture`, each ground `groundOf(tone)`
- [ ] Scenarios (Spec 7): `cover-editor` `Cover photo arriving` (91 late), `recents-home` `Cover arriving` (91 late); a scenario's `hold` wraps its demo in `PictureHold`
- **Browser check:** `e2e/kit-next-demo-wait-cover.spec.ts` at 1440 × 900 with the fade on: the Cover screen's front, the Whole book's Cover cell and the Books tile wait in the tone with the title, read in pixels

## Done when

- Check 6: the front 646.69 × 485 `rgb(30, 37, 38)` (pixels), the title white and in place, the spine and the back `rgb(50, 66, 73)`; the Cover cell and the Books tile the same colour with the title
- Check 3 on these places: a place drawn again after its picture arrived has opacity 1 in its first frame; reduced motion: `transition-duration` `0s`
- Existing cover / start / making specs pass with the default fixture (no `data-loaded` reader on these places)
