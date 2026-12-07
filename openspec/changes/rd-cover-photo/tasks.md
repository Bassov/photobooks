## Implementation

- [ ] 1. `PhotoBar` optional `caption` and `edge` (defaults unchanged)
- [ ] 2. `Cover.crop` and its drawing in `CoverFace`; the `CoverPhotoContext` slot on the front
- [ ] 3. `CoverPhoto` + `useCoverPhoto`: select, ring (ink / pair), bar, zoom, drag, Rotate, Replace, Remove + toast, `Del`, Esc, let go
- [ ] 4. Photo steps in the cover's history (`text.ts`), toast `Undo`
- [ ] 5. `CoverDemo` wiring and scenarios CV05, CV06, CV07, CV46
- [ ] 6. `e2e/kit-next-cover-photo.spec.ts`

## Manual test scenarios

1. `#/full/cover-editor?scenario=Photo selected`: ring and bar; Zoom 160 %, drag the photo; Rotate; Esc lets go; click the front selects again.
2. `Photo removed`: bare front, toast; `Undo` brings the photo back.
3. `Dark colour: photo selected`: light inner line, bar edge; pick _Photo all over_: ink ring, no edge.
