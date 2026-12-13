# design-r89-inspector-photo

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item design-r89-inspector-photo
Status: done

Round 89 of the redesign program (phase K, kit only, new tree `uikit/next/src`), from Designer parity rd-demo-book p2 (2026-12-13, NOT PASS): Must M269. Hand-off `rd-demo-book.md` 3 (row inspector) and Spec 4 "Inspector photo": the inspector's photo is `06.webp`, 2880 × 3840 px (from `PHOTOS`), ppi by the kit's `ppiOf`; the missing file of pages 7–8 is 06.

## Scope

- [ ] M269: the `inspector` scenarios `Frame`, `A frame style, the list open`, `Save as a style`, `Locked` and `A missing file` (`uikit/next/src/design/scenarios/inspector/`) select 06's own frame on page 8 (`s1`) instead of the hero (05); the Photo section reads `06.webp`, `2880 × 3840 px` and `ppiOf`'s value; the missing file is 06
- **Browser check:** `/uikit/#/full/inspector?scenario=Frame` (then the other four): the Photo section reads `06.webp`, `2880 × 3840 px`, `637 ppi`; `A missing file` reads `06.webp`, `Not in Thailand 2026`

## Done when

- Each of the five scenarios shows `06.webp`, `2880 × 3840 px` and the `ppiOf` value, pinned by number (`637 ppi`: 2880 px over 06's 114.8 mm), and the thumb paints 06's file
- Checks in `e2e/kit-next-r89-inspector-photo.spec.ts`
