# rd-foundation-choices

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-choices
Status: done

## Scope

Redesign program stage `rd-foundation`, item F5 (Owner 2026-12-05): the choices of the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-foundation` and `rd-foundation-1`, the Designer specs `rd-foundation` (sections 3, 4, 5, 7) and `rd-foundation-1` (general lines; F5 changes nothing). Owner decisions D8 (no interface size), D9 (no Cyrillic in the typefaces) and D10 (no radio, no two-ended slider).

- [ ] Components `Checkbox` (off, on, mixed; wrong with its line), `CheckboxGroup`, `Switch`, `Slider` (one thumb; a line without fill for a value from the middle) and `Stepper` (at its least / most that button ink 22 %), each in `uikit/next/src/ui/<Name>/` with the `pk-` prefix, behaviour from React Aria, states forced by `data-force`
- [ ] Cards, one file each: Choices (Tick box · Switch down; Off · On · Mixed · Hover · Focus · Disabled · Wrong across, "–" where a form has no state; a group, switch rows and a wrong tick box under the matrix) and Sliders and stepper (four slider rows, hover, and the stepper at rest, at its least, typing, disabled); no Radio row, no two-ended slider
- [ ] `e2e/kit-next-choices.spec.ts`: computed values of the Switch (30×18 r 9, thumb 14 at 2 / 14, hover `#262824` when on), Checkbox (16, r 4, hover, wrong inset 1.5 px ink), Slider (line 2 px, thumb 12, hover ring, focus ring `0 0 0 2px surface, 0 0 0 4px ink` and no outline) and Stepper (h 28, buttons 24×28, value min-w 22, the end button ink 22 %), disabled opacity .38, at rest and in the real state equal to the forced specimen; Space toggles, arrows / Home / End move the slider, arrows and buttons change the stepper and stop at its ends, focus ring from the keyboard only; matrix columns at 1440, 1280, 1024; no page-level sideways scroll at 1440×900, 1280×800, 1024×768; no radio and no second thumb on the page
- **Browser check:** `/uikit/next/#/components/choices` at 1440 and 1024: the two cards, hover / Tab / Space on the tick boxes and switches, arrows on a slider and the stepper
- **Done when:** `e2e/kit-next-choices.spec.ts` and `e2e/kit-next-tree.spec.ts` green, `pnpm uikit:build && pnpm uikit:qa:quick` green, `uikit/src/**` and `uikit/scripts/qa.mjs` untouched, no Tailwind / cva / lucide in the new tree
