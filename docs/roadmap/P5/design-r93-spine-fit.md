# design-r93-spine-fit

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r93-spine-fit
Status: done

## Scope

- [ ] Round 93 M276 (Studio switch-accept hand-off C1): the kit's spine text is cut on three of the four cover
      designs (`THAILAND, SUMME`) because `uikit/src/cover/CoverSet/layout.ts` caps it at each design's own front
      title size. New rule (replaces that sentence of rd-cover 4.1): size =
      `min(max(11, 0.55 × spine width), max(0.035 × front width, 0.033 × cover height))`, the same on all four
      designs; then, while the run is longer than 90 % of the spine height, step down 0.1 px, floor 11 px; only a
      text still too long at 11 px is cut. Weight 600, capitals, tracking 0.12 em, reading down from 5 % under the
      top: unchanged. Every caller of the spine size is fixed (CoverSet with and without the spine place).
- **Lane:** `uikit/src/cover/**` + its e2e only (no `design/`, `frame/`, `masters/`, `kit/`, `book/`, `src/`).
- **Done when:** e2e in `e2e/kit-next-cover-*.spec.ts`, measured run vs room: in `#/demo` place Cover (spine
  69.3 × 485) all four designs show `Thailand, summer 2026` whole at 22.6 px ±0.1, run 346 ±2 of ~437; cover-editor
  scenarios `Cloth with a photo, no photo`, `Title band, no photo`, `Type only` (and dark colours) whole; a 41-char
  title (`Thailand, summer 2026: Bangkok, Koh Samui`) fits at 14.9 px ±0.1. Unit test of the size function covers
  the three cases and the 11 px floor.
- **Browser check:** `/uikit/#/full/cover-editor?scenario=Type only` and `#/demo?scenario=Cover`: the spine reads
  `THAILAND, SUMMER 2026` whole.
