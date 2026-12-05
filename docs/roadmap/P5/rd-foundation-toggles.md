# rd-foundation-toggles

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-toggles
Status: done

## Scope

Redesign program stage `rd-foundation`, item F3 (Owner 2026-12-05): toggles, tabs and toolbars in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-foundation` and `rd-foundation-1`, the Designer specs `rd-foundation` (sections 3, 4, 5, 7) and `rd-foundation-1` (state-matrix rules). Owner decisions D8 (no interface size), D9 (no Cyrillic in the new typefaces) and D10.

- [x] Components, each in `uikit/next/src/ui/<Name>/` with the `pk-` prefix, behaviour from React Aria, states forced by `data-force`: `ToolGroup` / `Tool` (one of several, the current tool ink), `ViewToggle` / `ViewToggleGroup` (each on or off; on ink 9 %, on under the pointer ink 14 %), `Segmented` and `Tabs` (the same look with counts, `role="tablist"`), `Chip` / `ChipGroup` (a filter row in mono) / `ChipTrigger` (a select's trigger: look and open state only), `Toolbar` with `Pager`, `ToolbarRule`, `ZoomButton`, `LayoutPicker` / `LayoutThumb`
- [x] Cards, one file each: Toggles and tabs (230, span 7: the Studio's two lines and a state matrix Tool, View, Segmented, Chip, Chip that opens × Default, Hover, Focus, Pressed, Disabled, On or open) and Toolbars (250, span 12: Arrange and Design bars)
- [x] `e2e/kit-next-toggles.spec.ts`: computed values of every Spec section 4 row for these components at rest and in the real state (pointer hover, Tab focus, mouse down, disabled) equal the spec and the forced specimen; arrows move within Segmented, Tabs, ToolGroup, a chip filter and the Toolbar, one Tab stop each; matrix columns at 1440, 1280, 1024; cards one column at 1024; no page-level sideways scroll at 1440×900, 1280×800, 1024×768; every specimen painted where it stands
- [x] `e2e/kit-next-buttons.spec.ts` reads only its own cards and the Actions side rows (Toggles and tabs, Toolbars added)
- **Browser check:** `/uikit/next/#/components/toggles` at 1440 and 1024: the two cards, hover / Tab / arrows on the specimens, tooltips on the tools
- **Done when:** the three kit-next e2e specs green, `pnpm uikit:build && pnpm uikit:qa:quick` green, `uikit/src/**` and `uikit/scripts/qa.mjs` untouched, no Tailwind / cva / lucide in the new tree

## Done

The Studio's Toggles and tabs card also shows "Switch with its word": `Switch` is a Choices component and lands with the fields item (F4); the card leaves it out until then.
