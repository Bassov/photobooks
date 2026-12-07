# rd-settings-r62-head-focus

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-settings-r62-head-focus
Status: done

## Scope

Redesign program stage `rd-settings`, round 62 (Designer parity p3 2026-12-07, Must M198), kit only, new tree `uikit/next/` only. The cut shop name in the card head is a tab stop with no visible focus ring: `h2.pk-shop-name` has `overflow: hidden` and clips the ring of `span.pk-shop-name-text` on all four sides. Intended: the folder name's ring (2 px `--ink`, 2 px away, radius 2), here 864,146 → 1194,173.19, 4 px before the "…" at 1198. M194 (tooltip bottom, offset 8, only when cut, no `title`) unchanged.

- [ ] `settings/ShopCard/ShopCard.css`: no `overflow` on `.pk-shop-name` (the words cut themselves)
- [ ] `settings/CutText`: the focus ring on CutText itself (`CutText.css`, `.pk-cut:focus-visible`), so every cut value has the same ring (also a setup step's result, radius 0 before); the folder's own rule in `demo/LibrarySection.css` goes
- [ ] `e2e/kit-next-settings-cut-names.spec.ts` M198: the ring painted on all four sides (ink ≥ 0.9 per side, clipped screenshot), its box within 1 px of 864,146 → 1194,173.19 at 1440 × 900; the same paint check for a setup step's cut result
- **Browser check:** `/uikit/next/#/full/settings-print-shops?scenario=A shop of your own` at 1440 × 900: rename the shop to a long name, Shift+Tab from the "…": a whole 2 px ink ring around the cut name
- **Done when:** `e2e/kit-next-settings-cut-names.spec.ts` green (M198 and M194); `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
