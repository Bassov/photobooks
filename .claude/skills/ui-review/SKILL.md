---
name: ui-review
description: 'Short UI review checklist for Photobooks — design system, a11y, component states, density, and layout smoke. Use when reviewing or shipping UI in an OpenSpec design/apply, or when asked to deslop / audit a screen. Not a full design-system authoring pipeline. Mandatory when UI is in scope before push/archive (see openspec/config.yaml).'
---

# UI review (short)

List findings as `[severity] area — issue — fix`. Block on a11y, missing critical states, or layout-smoke failures.

## Pass/fail gates

- **Design system:** `.claude/rules/design.md` holds (tokens/primitives from `docs/design.md`, kit wins on gaps).
- **A11y:** visible focus, keyboard path for primary actions, labeled controls, contrast, `prefers-reduced-motion` respected for non-essential motion; errors and status never by colour alone.
- **States:** interactive controls cover default / hover / focus / disabled / loading / error where applicable.

## Layout smoke (fail if any; on a real preview or Playwright, never from code reading alone)

- **Empty:** empty-state copy is readable in one flow (not one word per line / crushed into a ~1px virtualizer window). Prefer e2e bounding-box assertions.
- **Happy:** the primary changed surface shows the claimed UX (e.g. aspect silhouettes, `object-fit: contain`, status strip).
- **Scroll / interact:** for lists or scrollports, mid-scroll the visible area is filled when more content still exists (no large dead zone while the scrollbar can move further). Fixed window item counts alone are not enough for variable-width/height virtualization.
- **Packing:** adjacent cards/items leave a uniform small gap from each card’s end — not leftover space from a max-width/max-height stride.
