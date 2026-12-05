# rd-cover-tone

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-tone
Status: done

## Scope

Redesign stage rd-cover, item C21 (spec rd-cover-2 §2, §4.1, §4.10.4, §6, §7; Studio hand-off rd-cover-2 4.1; reference port `d-tone.mjs`). One shared tone rule for the new kit's cover marks, before C5, C6, C7, C9 import it. Kit only, new tree only (`uikit/next/`). Nothing on screen.

- [x] `uikit/next/src/cover/demo/tone.ts`, self-contained (hex in, numbers/booleans out, imports nothing): `INK`, `ON_INK`, `luminance`, `mixHex` (8-bit rounding per channel), `contrast`, `lightOn`, `tintOf`, `wordsOn` → `{ tone: "ink" | "on-ink", alpha: 0.62 | 1 }`
- [x] `e2e/kit-next-cover-tone.spec.ts` imports `tone.ts`: the six rows of 4.1 (`lightOn`, ink contrast to one decimal, `tintOf`, `wordsOn`); `#606060` dark, `#616161` not; the three grey-word edges of 4.10.4; RGB cube in steps of 5: mark and words contrast ≥ 3
- **Browser check:** none (no page, scenario, token or component)
- **Done when:** the new spec and the existing `e2e/kit-next-*.spec.ts` are green; `uikit/src/**` untouched
- **Hard nos:** no edit outside `uikit/next/src/cover/demo/tone.ts` and `e2e/kit-next-cover-tone.spec.ts` (besides this item); no interface size (D8); no marks (C5, C6, C7, C9)
- **UI kit:** none (helpers only)
