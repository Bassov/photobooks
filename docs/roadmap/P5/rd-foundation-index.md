# rd-foundation-index

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-index
Status: done

## Scope

Redesign program stage `rd-foundation`, item F10 (Owner 2026-12-05): the index of the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-foundation` (4.8) and `rd-foundation-1` (4.1, 4.3), the Designer specs `rd-foundation` (6.1, 6.2, 6.3, 6.5, 7) and `rd-foundation-1` (1.2 and its F10 check line). Owner decisions D8 (no interface size), D9 (no Cyrillic in the new typefaces) and D10 (the index is search and counts only: no kind filter, no milestone filter, no "Collapse all", no fold).

- [ ] Registry: one manifest per stage `uikit/next/src/pages/<stage>.ts` (`rd-start` … `rd-shelf`), seeded from the Studio's `_ks.js` SCREENS (9 screens, 22 features: title, slug, old kind, old milestone, scenario names from PROGRAM.md), every entry `built: false`; `pages/index.ts` joins them in program order; a hidden `kit-sample` entry (6.7) as a registry entry only
- [ ] Shots: the Studio's screen shots scaled to 300 px wide in `uikit/next/public/shots/` with the photographs' credit lines beside them; shown cover, from the top
- [ ] Index page (`uikit/next/src/kit/IndexPage.tsx` + `IndexPage.css`): head (title, words, search 280 × 34 with the `/` key, "Open the demo" disabled), the tools line holding the count alone (`N screens, M features` / `m of M features`), groups by screen in two columns (shot, name, count, "Open the screen", rows), not-built rows (name and right cell `--ink-3`, right cell = stage id, still a link), Archive cell (`../index.html#/`), foot
- [ ] Search over screen titles, feature names and slugs, case-blind; `/` focuses, Esc clears; a screen with no match is not shown; nothing matches = 15b with the query and "Clear the search"; the query and the scroll position come back after Back
- [ ] Widths (rd-foundation-1 1.2): columns `min(1180px, 100% − 48px)`; 720–1099 one column, shot 150, the search shrinks; under 720 the phone layout (head wraps, search full width without the key, two-line group head, rows without slug, Archive one column)
- [ ] Shot under the pointer: lifts 2 px with `--shadow-object`, pressed back down, focus ring 2 px radius 4; reduced motion: shadow only
- [ ] `e2e/kit-next-index.spec.ts`
- **Browser check:** `/uikit/next/#/` at 1440, 1024 and 390: groups, shots, not-built rows, search with `/` and Esc, 15b and its link, a shot under the pointer, Back from a feature restores the search and scroll
- **Done when:** `e2e/kit-next-index.spec.ts` green (search, `/`, Esc, counts both forms, 15b + clear link, Back restores, Archive address, not-built row colours and stage-id cell, index at 1440, 1024 and 390 with 1.2's numbers ≤ 0.5 px, shot hover values, no filter or fold control in the DOM, no page-level sideways scroll at 1440 × 900, 1280 × 800, 1024 × 768, 390 × 844, shots and 15b checked by paint); `e2e/kit-next-tree.spec.ts` and `e2e/kit-next-buttons.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `uikit/scripts/qa.mjs` untouched
