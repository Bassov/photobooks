## Implementation

- [ ] 1. `cover.ts`: `photoState`, `coverAt`, A's title in ink when bare; `CoverDemo` start + keep (two lines)
- [ ] 2. `CoverFace` (+ css): bare place per design, `Drop a photo` words, the missing mark; `CoverSet` words on, `CoverBar` mark off
- [ ] 3. `coverNote.ts` and the Cover cell's note in `FlatplanCell`
- [ ] 4. Scenarios CV03, CV09–CV12, CV18
- [ ] 5. `e2e/kit-next-cover-no-photo.spec.ts`

## Manual test scenarios

1. `#/full/cover-editor?scenario=No photo`: bare front, `Drop a photo` in its middle, title in ink; pick _Cloth with a photo_: the plate bare, words at 38 %; `Whole book`: the Cover cell `Cover` `no photo`.
2. `?scenario=File missing`: triangle in the front's middle, no words; `Whole book`: ▲ `missing`.
