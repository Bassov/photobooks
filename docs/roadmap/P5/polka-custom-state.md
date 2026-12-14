# polka-custom-state

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-custom-state
Status: done

## Scope

P16a of rd-prod-w2 (§10): core only, no UI; the caller is P16b.

- [x] `src/core/templates/customState.ts`: `isCustom(book, spreadId)`: true when an own photo frame's box is more than 0.5 mm from its layout's slot on any side, or the frame count differs; exactly 0.5 mm is still the layout; frames moved back onto the layout → not custom.
- [x] Tests beside it: 0.49 / 0.5 / 0.51 mm on each side, count differs, back on layout, spread without a layout; reuse the slot geometry helpers.
- **Done when:** the rules above proven by unit tests; `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; existing templates tests unedited and green.
- **Browser check:** N/A (core only).
