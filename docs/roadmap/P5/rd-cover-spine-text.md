# rd-cover-spine-text

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-spine-text
Status: done

## Scope

Redesign program stage `rd-cover`, item C6 (Owner 2026-12-05): the spine's text typed in its field in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-cover` (4.4, `.k-spinesel`, `.k-spinefld`) and `rd-cover-2` (4.3, 4.5) and the Designer specs `rd-cover` (§3 `Spine selected, SpineField`, §4.4, §4.8, §5 CV17, §6 C6, §7 C6) and `rd-cover-2` (§3 `Spine typed, the spine dark`, 4.10.1 by `cover/demo/tone.ts`, 4.10.2, §5 CV44, CV45, §6 C6, §7 C6). Owner decisions D8 (no interface size), D9, D10. After C5 `rd-cover-text`, B9 `CaptionField`, C21 `rd-cover-tone`.

- [ ] `cover/SpineField/`: the whole spine is the place: under the pointer 1 px inset in the cover's ink at 60 %; a click, Enter or F2 opens `SpineField` (rd-book's `CaptionField` as is: 13 / 1.35, padding 4 8, radius 4, 1 px ink + `--shadow-object`, 25.55 tall) 8 px inside the front's left edge, 22 px under the cover's top, growing up to the front's width − 16; meanwhile the spine has the 2 px ink line around it and shows each letter as typed; text longer than the spine is cut 5 % above its lower edge; the keyboard's ring ink, 2 px, 2 px away on any colour
- [ ] on a dark spine (`lightOn` of `tone.ts`) the typed line is the pair `0 0 0 2px ink, inset 0 0 0 2px --on-ink`, radius 2; a colour picked while typed redraws it at once and leaves the field open; the hover line and the field unchanged
- [ ] the follow rule: a new book's spine says the title (and follows it as typed); once the spine's text is edited (also cleared) it no longer follows; Enter and a click elsewhere keep, Esc brings the old one back, one kept change is one step of the top bar's Undo / Redo
- [ ] scenarios CV17 `Spine typed`, CV44 `Dark colour: spine under the pointer`, CV45 `Dark colour: spine typed`
- [ ] `e2e/kit-next-cover-spine-text.spec.ts`
- **Browser check:** `/uikit/next/#/full/cover-editor?scenario=Cover` at 1440 × 900: the pointer over the spine draws the thin inset line; a click opens the field over the front's top-left and the 2 px ink line around the spine; typing shows the letters on the spine, Esc brings the old text back, Enter keeps it and the top bar's Undo takes it back; after that the title no longer moves the spine; `Dark colour: spine typed` shows the ink and light pair on the near-black spine
- **Done when:** `e2e/kit-next-cover-spine-text.spec.ts` green (CV17, CV44, CV45 with the Spec's numbers, sizes ≤ 0.5 px, colours exact; keep, Esc, one Undo step, the follow rule, the cut at 95 %; one paint check of the pair of lines on the dark spine from clipped screenshot pixels); `kit-next-cover-*.spec.ts` and `kit-next-pages.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `book/**` untouched
