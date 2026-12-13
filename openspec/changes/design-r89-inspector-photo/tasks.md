## Implementation

- [x] 1. `Frame`, `A frame style, the list open`, `Save as a style`, `Locked` select `s1` (06); style looks keyed `s1` — `e2e/kit-next-r89-inspector-photo.spec.ts`
- [x] 2. `A missing file` marks `s1` missing (06.webp) — `e2e/kit-next-r89-inspector-photo.spec.ts`
- [x] 3. Moved pins updated — `e2e/kit-next-design-inspector-frame.spec.ts`, `e2e/kit-next-design-inspector-several.spec.ts`, `e2e/kit-next-design-photo-states.spec.ts`, `e2e/kit-next-design-styles.spec.ts`

## Manual test scenarios

1. `/uikit/#/full/inspector?scenario=Frame`: Photo reads `06.webp`, `2880 × 3840 px`, `637 ppi`; the thumb shows the poncho photo; header `Page 8`.
2. `?scenario=A%20missing%20file`: `06.webp`, `Not in Thailand 2026`, the missing frame on page 8.

- problem (harness): agent manual-qa drives the prod editor shell, not the kit's `#/full` routes; kit-only change.
- OK 1–2 by Playwright: `e2e/kit-next-r89-inspector-photo.spec.ts` (5/5) and the four updated inspector specs (27/27 passed locally); ui-review: no chrome change, no findings.
