# rd-settings-library-site

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-settings-library-site
Status: done

## Scope

Redesign program stage `rd-settings`, item T2 (Owner 2026-12-05): Library's states, the No-Save rule and Site's rules in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-settings` (4.1 No Save, 4.2, 4.6) and the Designer spec `rd-settings` (§4.1 long values, §4.2, §4.3, §4.5, §5 ST02–ST04, ST07, ST08, §6 T2, §7 T2). Owner decisions D8, D9, D10. Uses `Skeleton` and `Tooltip` of rd-foundation read-only. Change folder's question (T3), Print shops (T4, T5) and Hosting (T6–T9) are not here; `pages/rd-settings.ts` is untouched (the screen stays not built until T10).

- [ ] `settings/demo/useKept.ts`: a value is kept on leave and on Enter, Esc puts back what was kept and keeps focus; a wrong value is not kept and is checked again on every change; an empty value that must hold something goes back
- [ ] Library: `access` ok / ask / lost / reading; `Allow access` under the row turns it fine and counts the books at once; `Not counted` in `--ink-2`; the folder not found with its line; being read, skeleton lines 28 and 52 in place of `Books` and `Preview cache`, the values fading in after 3 s; the folder's name and place cut with an ellipsis, the whole text in a tooltip
- [ ] Site: the three fields kept by `useKept`; the Intro `maxLength` 160, a line break typed or pasted is a space, the count `n / 160` at the hint line's right end (part of the description), ink 600 from 150, a hidden status line says `10 characters left` once; the Intro's placeholder follows Author as it is kept
- [ ] Scenarios ST02 Library, Chrome asks again; ST03 Library, folder not found; ST04 Library, being read; ST07 Site, no values; ST08 Site, near the end
- **Browser check:** `/uikit/next/#/full/site-settings?scenario=Library, Chrome asks again` at 1440 × 900: the access row 53.19 tall with `Allow access` 103 × 28 under the words; pressing it shows `9` and `Allowed, to read and to write`. `?scenario=Site, near the end`: the Intro in hand, 86 tall, `151 / 160` in ink 600
- **Done when:** `e2e/kit-next-settings-library-site.spec.ts` green: ST02–ST04, ST07, ST08 (the 53.19 row, words, skeletons then values under `page.clock`; kept on leave and Enter, Esc puts back; 160 stops typing, a pasted line break is a space, the count's weight at 149 / 150); numbers from `measure.json` board `52`, sizes ≤ 0.5 px, colours exact, visibility checked once by paint; no pin of `kit-next-index.spec.ts` / `kit-next-pages.spec.ts` moves; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
