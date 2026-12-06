# rd-cover-text

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-text
Status: done

## Scope

Redesign program stage `rd-cover`, item C5 (Owner 2026-12-05): the text places of the cover in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-cover` (4.4, `.k-covertext`, `.is-hover`, `.is-edit`, `.is-ph`, `.k-caret`) and `rd-cover-2` (4.2, 4.5) and the Designer specs `rd-cover` (§2, §3 `CoverText`, §4.4, §4.8, §5 CV13–CV16, §6 C5, §7 C5) and `rd-cover-2` (§3, 4.10.1 ground by `cover/demo/tone.ts`, 4.10.2, §5 CV36, §6 C5, §7 C5). Owner decisions D8 (no interface size), D9, D10. After C2 `rd-cover-screen`, C21 `rd-cover-tone`, C3 `rd-cover-bar`.

- [x] `cover/CoverText/`: the title and the back's text as text places on the Cover screen: at rest the type alone; under the pointer 1 px in the text's colour at 60 %, 7 px above and below, 12 px at the sides; typed: 2 px ink, 9 px and 14 px out, a caret 1.5 px in the text's colour as tall as the type; empty: `Add a title`, `Add text on the back` in the place's own type at 55 % (Cover screen only, never in the whole book's cells); a button named by place and text, Enter or F2 or a click starts typing; the keyboard's ring 2 px, 2 px away, radius 2
- [x] the typing box and the ring take their ground by rd-cover-2 4.10.1 (`lightOn` of `tone.ts`): light (`--on-ink` box, yellow ring) for the back and for the title on _Cloth with a photo_ and _Type only_ on a dark colour and for a white title on _Photo all over_; ink on the band and elsewhere
- [x] `cover/demo/text.ts`: Enter and a click elsewhere keep the text (line breaks become spaces), Esc brings the old one back, one kept change is one step of the top bar's Undo / Redo; the faces and the spine follow the text as it is typed
- [x] scenarios CV13 `Text under the pointer`, CV14 `Title typed`, CV15 `Back text typed`, CV16 `Empty text places`, CV36 `Dark colour: text typed`
- [x] `e2e/kit-next-cover-text.spec.ts`
- **Browser check:** `/uikit/next/#/full/cover-editor?scenario=Cover` at 1440 × 900: the pointer over the back's sentence draws the thin line 7 / 12 px out; a click draws the 2 px ink box 9 / 14 px out with the caret; typing changes the back, Esc brings the old one back, Enter keeps it and the top bar's Undo names the step and takes it back; `Dark colour: text typed` shows the light box on the near-black
- **Done when:** `e2e/kit-next-cover-text.spec.ts` green (CV13–CV16 and CV36 with the Spec's numbers, sizes ≤ 0.5 px, colours exact; keep, Esc, one Undo step; placeholders absent in the Cover cell; one paint check of the caret and the typing box); `kit-next-cover-*.spec.ts` and `kit-next-pages.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
