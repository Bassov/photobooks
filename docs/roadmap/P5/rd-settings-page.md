# rd-settings-page

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-settings-page
Status: done

## Scope

Redesign program stage `rd-settings`, item T1 (Owner 2026-12-05): the Settings page in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-settings` (4.1, 4.2, 4.6) and the Designer spec `rd-settings` (§1, §2 tree, §3 rows SettingsBar, SettingsPage, SectionList, SettingsRows, ReadRows, §4.1 the page, §5, §6 T1, §7 T1). Owner decisions D8 (no Interface section, no interface size), D9 and D10 (D10.11: scrolling and the narrow forms are decided here). Uses rd-frame's `BackButton` read-only (`frame/**` untouched). Library states, the Site count and its rules, Change folder's question, Print shops and Hosting are T2–T9: clean slots, no stand-ins.

- [ ] `uikit/next/src/settings/`: `SettingsBar` (the back button, then `Settings`), `SettingsPage` (grid `148px 420px minmax(0, 1fr)`, gap 40, 1040 centred, 28 under the bar, `data-form` full / fluid / under / one from a `ResizeObserver`, everything under the bar scrolls, 40 px at the bottom), `SectionList` (Library, Hosting, Print shops, Site; under 720 a `Select` `Section` 240 × 28 above the title), the lead, `SettingsRows`, `ReadRows`
- [ ] `settings/demo/` (`words.ts`, `state.ts`, the Library and Site sections at rest) and the scenarios ST01 Library, ST06 Site, ST09 From Start as files `settings/scenarios/<slug>/<nn>-<name>.tsx` collected with `import.meta.glob`
- [ ] `pages/rd-settings.ts` rewritten once with the four pages of spec §5 (site-settings, settings-hosting, settings-hosting-setup, settings-print-shops), built flags by glob, the screen not built until T10
- [ ] `e2e/kit-next-settings-page.spec.ts`; index and pages pins for Settings 1 → 4 features (totals 28 → 31)
- **Browser check:** `/uikit/next/#/full/site-settings?scenario=Library` at 1440 × 900: the list at 188, 84, the title at 388, 84, the folder row and three read rows; `Site` shows three fields; at 719 wide the list is a `Section` select
- **Done when:** `e2e/kit-next-settings-page.spec.ts` green: screen `settings` lists four pages; ST01 boxes (list 188, 84; title 388, 84; lead 128; row 164.56 / 54; read rows 232.56, 262.56, 292.56 / 41.98; `Change folder…` 114 × 28), ST06 (rows 183.13, 242.92, 302.72; area 262 × 68), the bar, no `Interface` row and no `input[type=radio]`, `data-form` at 1072, 1071, 980, 979, 720, 719, the page scrolls and the bar does not; numbers from `measure.json`, sizes ≤ 0.5 px, colours exact, visibility checked once by paint; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `frame/**` untouched
