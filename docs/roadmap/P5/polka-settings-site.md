# polka-settings-site

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-settings-site
Status: done

## Scope

P43b of Designer Spec `rd-prod-w7` §5 (UI ref `uikit#/feature/site-settings`; D8: no interface size; D9: no
book face, the chrome face with the system fallback).

- [ ] `src/polka/settings/sections/Site.tsx` draws the kit's `SiteFields` through `kitSettings.ts`;
      `src/polka/settings/siteModel.ts` (+ unit test): `getSiteSettings()` → values, kept on leave / Enter by
      `setSiteSettings` (trimmed, inner whitespace collapsed), Esc puts back and keeps focus; title / author 80,
      Intro 160, a pasted line break is a space (LS06, LS08, limits).
- [ ] LS07 placeholders `Polka`, `Your name`, `Books by <author>.` / `A line or two about your books`; the author
      changes the Intro's placeholder at once. The Site section joins the built list.
- [ ] e2e Musts I1–I6 in `e2e/polka-settings.spec.ts`; I6: the exported site's title, author and lead.
- **Browser check:** `?ui=polka&testLibrary=1`, Settings → Site: type, Tab, reload: kept; Esc puts back.

## Done when

I1–I6 green in `e2e/polka-settings.spec.ts` (P43a's tests stay green); siteModel's unit test covers keep / Esc /
trim / collapse / limits / line break; `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
