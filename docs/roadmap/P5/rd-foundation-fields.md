# rd-foundation-fields

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-fields
Status: done

## Scope

Redesign program stage `rd-foundation`, item F4 (Owner 2026-12-05): the field components of the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-foundation` and `rd-foundation-1`, the Designer specs `rd-foundation` (sections 3, 4, 5, 7) and `rd-foundation-1` (the F4 lines: the select list's limits). Owner decisions D8 (no interface size), D9 (no Cyrillic in the new typefaces) and D10 (the index is search only).

- [x] Components `TextField`, `NumberField` (unit), `SearchField` (shortcut key, clear ×, Esc clears), `TextArea`, `Select` / `ListBox`, `Field` (label beside or above, hint, message), `FieldMessage` (tied with `aria-describedby`; a wrong field has `aria-invalid`), each in `uikit/next/src/ui/<Name>/` with the `pk-` prefix, React Aria for behaviour, states forced by `data-force`; sizes 28 and 34
- [x] The select's list: under its trigger 4 px away, flip allowed, `max-height` = window height − 16 (8 px clear above and below), scrolls inside with its 6 px padding, the ticked row in view on opening, the focused row scrolled into view, `overscroll-behavior: contain`, thin scroll bar
- [x] Cards, one file each: Fields (Text · Number with a unit · Select · Search down; With a value · Empty · Hover · Open or typing · Disabled · Wrong across), Select and list, Labels and messages; the Links card gains its labels line (a label beside a field, a label above one)
- [x] `e2e/kit-next-fields.spec.ts`: computed values of every field at rest and in the real state (pointer hover, typing, Tab focus, disabled, wrong) equal the spec and the forced specimen equals the real state; Select opens with Enter, Space and Alt+↓, arrows move, Esc closes and focus returns; SearchField Esc clears; a list of 40 rows in a 1024 × 400 window keeps 8 px clear top and bottom, scrolls, shows the ticked row on opening and keeps the focused row in view; matrix columns at 1440, 1280, 1024; cards one column at 1024; no page-level sideways scroll at 1440×900, 1280×800, 1024×768
- **Browser check:** `/uikit/next/#/components/fields` at 1440 and 1024: the Fields matrix, hover / typing / Tab on the specimens, a select opened by keyboard and by pointer
- **Done when:** `e2e/kit-next-fields.spec.ts`, `e2e/kit-next-tree.spec.ts` and `e2e/kit-next-buttons.spec.ts` green, `pnpm uikit:build && pnpm uikit:qa:quick` green, `uikit/src/**` and `uikit/scripts/qa.mjs` untouched, no Tailwind / cva / lucide in the new tree
