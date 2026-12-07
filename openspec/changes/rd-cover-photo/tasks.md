## Implementation

- [x] 1. `PhotoBar` optional `caption` and `edge` (defaults unchanged) — 7a727283; frame/book specs green
- [x] 2. `Cover.crop` and its drawing in `CoverFace`; the `CoverPhotoSlot` context on the front — 7a727283
- [x] 3. `CoverPhoto` + `useCoverPhoto`: select, ring (ink / pair), bar, zoom, drag, Rotate, Replace, Remove + toast, `Del`, Esc, let go — `e2e/kit-next-cover-photo.spec.ts` CV05, CV06
- [x] 4. Photo steps in the cover's history (`text.ts`), toast `Undo` — spec CV05 Remove, CV07, Rotate + Undo
- [x] 5. `CoverDemo` wiring and scenarios CV05, CV06, CV07, CV46 — `05-cover-photo.ts`
- [x] 6. `e2e/kit-next-cover-photo.spec.ts` — 10 passed

## Manual test scenarios

1. `#/full/cover-editor?scenario=Photo selected`: ring and bar; Zoom 160 %, drag the photo; Rotate; Esc lets go; click the front selects again.
2. `Photo removed`: bare front, toast; `Undo` brings the photo back.
3. `Dark colour: photo selected`: light inner line, bar edge; pick _Photo all over_: ink ring, no edge.

OK (cited): agent manual-qa drives the product editor shell, not the kit; the three walks are the real-pointer / keyboard e2e of `e2e/kit-next-cover-photo.spec.ts` (10 passed) plus `pnpm uikit:qa:quick` (63 passed).
