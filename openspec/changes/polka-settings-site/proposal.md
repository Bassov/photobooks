## Proposal

Roadmap: `docs/roadmap/P5/polka-settings-site.md` (scope / Done when; Designer Spec rd-prod-w7 §5 P43b, UI ref `uikit#/feature/site-settings`).

### Scope out

- The site-settings store (`src/editor/siteSettingsStore.ts`, `src/project/**`): read and written as is (Spec (4)).
- Hosting / Print shops slots, the "…" rows (P43c), the old Settings screen (P51).
- LS05's `Switch back`: P43a already ships it (`sections/Library.tsx`), nothing to add.

### Delta / Risk

- KS1 left `SiteFields` out of the Settings door: one door line in `src/polka/kitSettings.ts` and `SETTINGS_MODULES` (P43a's precedent), named in the PR.
- UI: empty (LS07 placeholders), happy (kept on Tab / Enter, survives reload, exported), interact (Esc puts back, the count at 149/150/160) locked in `e2e/polka-settings.spec.ts`; no scrollport change.
