# rd-finish-widths

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-finish-widths
Status: done

## Scope

Redesign program stage `rd-finish`, item N8, the last of the stage (Owner 2026-12-05): the Finish screen's four pages at every width in the new kit, kit only, new tree `uikit/next/` only. Design: the Designer spec `rd-finish` (§4.1 the sheet's box, §5 FS03–FS06, §6 N8, §7 N8) and the narrow rules of `rd-foundation-1` §1–4. Owner decisions D8 (no interface size), D9 and D10.8 / D10.11.

- [ ] The pages `finish-sheet`, `pdf-export`, `in-app-publish` and `static-export` are rows of `e2e/kit-next-widths.spec.ts` at its widths: no sideways page scroll, nothing outside the window except inside a card that scrolls, the bar's children do not overlap
- [ ] FS03 (frame 1440 × 560: sheet 200, 16, 1040 × 528, the right side scrolls), FS04 (frame 1024 × 768, a folder chosen: sheet 16, 74, 992 × 625.31, book 252 × 189), FS05 (frame 880 × 700: no book's side, sheet 640 wide, centred) and FS06 (PDF 46 %, Publish 64 %, the website waits) checked in that spec, geometry ≤ 0.5 px where the spec gives numbers
- [ ] What fails is fixed inside `uikit/next/src/finish/**`; anything failing outside it is listed in the PR, not fixed
- [ ] The screen's shot `uikit/next/public/shots/finish.webp` refreshed from the built kit
- **Browser check:** `/uikit/next/#/full/finish-sheet?scenario=Short window`: the sheet 1040 × 528 at y 16 in the 1440 × 560 frame and its right side scrolls; the `finish-sheet` page at 390 px wide has no sideways scroll
- **Done when:** `e2e/kit-next-widths.spec.ts` green with the finish rows and FS03–FS06; every `e2e/kit-next-finish-*.spec.ts` still green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
