## Implementation

- [x] 1. `cover.ts`: `photoState`, `coverAt`, A's title in ink when bare; `CoverDemo` start + keep (two lines) — e2e CV03 title ink, CV12 pick keeps bare
- [x] 2. `CoverFace` (+ css): bare place per design, `Drop a photo` words, the missing mark; `CoverSet` words on, `CoverBar` mark off — e2e CV03, CV09–CV11, paint check
- [x] 3. `coverNote.ts` and the Cover cell's note in `FlatplanCell` — e2e CV18
- [x] 4. Scenarios CV03, CV09–CV12, CV18 — `03-cover-no-photo.ts`
- [x] 5. `e2e/kit-next-cover-no-photo.spec.ts` — 7/7 green

## Manual test scenarios

1. `#/full/cover-editor?scenario=No photo`: bare front, `Drop a photo` in its middle, title in ink; pick _Cloth with a photo_: the plate bare, words at 38 %; `Whole book`: the Cover cell `Cover` `no photo`.
2. `?scenario=File missing`: triangle in the front's middle, no words; `Whole book`: ▲ `missing`.

- OK (e2e walk, kit-only: manual-qa does not drive the kit): both walks are steps of `kit-next-cover-no-photo.spec.ts` (CV03, CV10, CV09, CV18), real clicks on the bar and `Whole book`.
