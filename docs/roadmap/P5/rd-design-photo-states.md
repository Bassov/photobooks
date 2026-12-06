# rd-design-photo-states

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-photo-states
Status: done

## Scope

Redesign program stage `rd-design`, item D10 (Owner 2026-12-05): the Photo section's states in the inspector in Design, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-design` 4.7, `05e` and `38`; the Designer spec `rd-design` (§3 row PhotoSection; §4.7; §5 IN03–IN06; §6 D10; §7 D10). Owner decisions D8 (no interface size), D9 and D10. Depends on D9 rd-design-inspector-frame and B13 rd-book-missing-frames (the missing look, imported). Styles (D11), spread sections (D12), several frames (D13), crop (D20) are other items.

- [x] `PhotoSection` `state`: photo, low (the ppi chip with the 11 px triangle, `121 ppi, low at this size`, row 53), missing (rd-book's missing frame as the place with the 14 px triangle, `Not in 2026-02 Oahu`, `Review missing files`, `Remove from frame`; 126 under the hairline), empty (the empty frame's place, `No photo`, `Drag one here from Photos`, `Place photo…` 103 × 28; 133)
- [x] Adjust opened: the word's row 20.5, three sliders −100 to +100 in rows of 28 with signed numbers, `Reset adjustments` returns three zeros; a slider's double click returns it to 0
- [x] The empty frame's panel: header `Empty frame` / `Page 8`, Photo (empty) and Frame, no Caption; `Remove from frame` leaves the frame empty
- [x] Scenarios `inspector` IN03 `Empty frame`, IN04 `A small file`, IN05 `A missing file`, IN06 `Adjust opened` (one file, by glob)
- [x] `e2e/kit-next-design-photo-states.spec.ts`
- **Browser check:** `/uikit/next/#/full/inspector?scenario=Adjust%20opened` at 1440 × 900: the Photo section with the low chip and Adjust opened at +12, 0, −8; `Reset adjustments` gives 0, 0, 0. `?scenario=A%20missing%20file`: the triangle place, `Not in 2026-02 Oahu`; `Remove from frame` turns the panel to `Empty frame`.
- **Done when:** `e2e/kit-next-design-photo-states.spec.ts` green at 1440 × 900 for every §6 check of IN03–IN06 and §6 D10: boxes 133, 126, row 53 with the low chip, Adjust rows 28 with signed numbers (≤ 0.5 px); `Reset adjustments` gives 0/0/0 by the fields' values; the states checked by paint once; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
