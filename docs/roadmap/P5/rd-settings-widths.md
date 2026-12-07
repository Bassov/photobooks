# rd-settings-widths

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-settings-widths
Status: done

## Scope

Redesign program stage `rd-settings`, item T10, the last of the stage (Owner 2026-12-05): the Settings screen's four pages at every width in the new kit, kit only, new tree `uikit/next/` only. Design: the Designer spec `rd-settings` (§4.1 the narrow window, §5 ST10–ST12, §6 T10, §7 T10) and the narrow rules of `rd-foundation-1` §1–4. Owner decisions D8 (no interface size), D9 and D10.9 / D10.11.

- [ ] The pages `site-settings`, `settings-hosting`, `settings-hosting-setup` and `settings-print-shops` are rows of `e2e/kit-next-widths.spec.ts` at its widths: no sideways page scroll, nothing outside the window except inside a card that scrolls, the bar's children do not overlap
- [ ] ST10 (frame 1024 × 768, Print shops: `fluid`, card 344), ST11 (frame 900 × 768, the keys failed: `under`, the card 24 under the column at 204, 616.83, 420 × 470.31) and ST12 (frame 480 × 800, Hosting in steps: `one`, column 16, 84, 420) and the `Section` select at 719 (16, 84; title 128; the card 16 and 24 under the column) checked in that spec, geometry ≤ 0.5 px where the spec gives numbers
- [ ] What fails is fixed inside `uikit/next/src/settings/**`; anything failing outside it is listed in the PR, not fixed
- [ ] The screen is marked `built: true` in `uikit/next/src/pages/rd-settings.ts`; its shot `uikit/next/public/shots/settings.webp` refreshed from the built kit
- **Browser check:** `/uikit/next/#/full/site-settings?scenario=Window 900`: the card 24 px under the column at x 204; the `site-settings` page at 390 px wide has no sideways scroll
- **Done when:** `e2e/kit-next-widths.spec.ts` green with the settings rows and ST10–ST12; every `e2e/kit-next-settings-*.spec.ts`, `kit-next-index` and `kit-next-pages` still green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
