## Implementation

- [x] 1. Kit contrast: `.pk-saved`, `.pk-fld-unit`, later `.pk-set-step-*` in `--ink-2`; a03ef7b1; pins `e2e/kit-next-frame-topbar.spec.ts`, `e2e/kit-next-fields.spec.ts`, `e2e/kit-next-rd-foundation-field-labels.spec.ts`, `e2e/kit-next-settings-setup.spec.ts` green.
- [x] 2. Kit ARIA: `ViewToggleGroup` without `aria-orientation` as a group; `CoverText` title lines spaced (a03ef7b1; `e2e/polka-a11y.spec.ts`, `e2e/kit-next-toggles.spec.ts`, `e2e/kit-next-cover-text.spec.ts` green).
- [x] 3. `isTypingTarget` counts a Select trigger and its open list (`src/editor/isTypingTarget.test.ts`, `e2e/polka-select-keys.spec.ts`).
- [x] 4. `KIT_FINDINGS` empty; `e2e/polka-a11y.spec.ts` green, light and dark (a03ef7b1).

## Manual test scenarios

1. The bar after a save: Saved reads grey, quieter than the book title.
2. A number field in the inspector: the unit `mm` reads grey next to the black figures.
3. Settings → Hosting, Set up hosting: the later steps read grey, the open one ink.

manual-qa: problem (harness) — all scenarios blocked at the welcome screen (start-session button intercepted by the header), no colour measured. Covered instead in Playwright on Polka: `e2e/polka-a11y.spec.ts` (axe colour-contrast over the bar, Design inspector, each Settings section incl. Hosting, light + dark: OK), `e2e/polka-select-keys.spec.ts` (OK), kit pins `--ink-2` = rgb(91, 95, 89) (OK).
