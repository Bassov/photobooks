# rd-cover-settings

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-settings
Status: done

## Scope

Redesign program stage `rd-cover`, item C11 (Owner 2026-12-05): Book settings in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-cover` (4.7; `12-book-settings`, kit.css `.k-pop`, `.k-grp`, `.k-sec-h`, `.k-r`, `.k-warn.is-lines`) and the Designer spec `rd-cover` (§2 tree, §3 `BookSettings`, `WarnBlock`, §4.7 the popover and the short window, §5 BS01, BS11, §6 C11, §7 C11), with the addenda `rd-cover-1`, `-2`, `-3`. Owner decisions D8 (no interface size), D9, D10. After R1 `TopBar` / `SizeButton`, B2, F3, F4, F5, F8. The size list, the pages' and numbers' rules and the shop list stay for C12–C14.

- [x] `cover/BookSettings/` (`BookSettings.tsx`, `.css`, `WarnBlock.tsx`): the popover 348 wide, 8 px under the size button, its four groups (Size, Pages, Page numbers, Print) live at the sample book's rest values from the kit's `Select`, `Segmented`, `NumberField`, `Stepper`, `Switch`; the shop's warnings as a slot; `cover/demo/settings.ts` (the values and the lists' words)
- [x] the opening hook: `frame/SizeButton` is the trigger of the popover a demo provides (`SizePopoverContext`); Esc or a click outside closes it and the focus returns to the size button
- [x] the short window: the popover is the window's height less its top and 8 px and scrolls inside
- [x] scenarios BS01 `Book settings`, BS11 `Short window` (`cover/demo/SettingsDemo.tsx`, `cover/scenarios/book-settings/`); the feature `book-settings` turns built
- [x] `e2e/kit-next-cover-settings.spec.ts`; the manifest pin of `e2e/kit-next-cover-face.spec.ts` that moves (book-settings built)
- **Browser check:** `/uikit/next/#/full/book-settings?scenario=Book%20settings` at 1440 × 900: the popover open under `28 × 21 cm 26 pages`, 348 × 677 at (276, 51), Size / Pages / Page numbers / Print; Esc closes it and the size button has the focus; a click on the size button opens it again with the focus on `Page size`
- **Done when:** `e2e/kit-next-cover-settings.spec.ts` green (BS01: box, groups, rows, stepper, switches with spec numbers ±0.5 px; one paint check that the popover shows from the size button; focus on opening and back; Esc; BS11 at 1440 × 760: 701 tall, content 848, scrolls inside); `kit-next-frame-*.spec.ts` and `kit-next-cover-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
