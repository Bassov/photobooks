# design-r122-settings-toasts

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r122-settings-toasts
Status: done

## Scope

- [x] M341 (Designer parity rd-prod-w7 p3, Round 122): when Settings opens (book "…" › `Settings`, Start "…" › `Settings`, Finish `Open Hosting settings`, any other opener) every standing toast of the screen under it closes at once and does not come back after Settings closes. Settings' own toasts keep working; M297, M298 hold. Every kit `ToastRegion` portals to the body, so the screen under Settings (hidden, inert) still drew its toasts, and its `Undo` acted on the book under the layer.
- Touch-set: `src/polka/settings/settingsHost.ts` (the queues under Settings, `hushUnder` / `useUnderToasts`), `src/polka/settings/SettingsScreen.tsx` (hush on mount, layout effect), `src/polka/screens/library.tsx` (Start's queue held), their unit tests, `e2e/polka-settings-toasts.spec.ts`.
- **Browser check:** 1440 × 900: whole book, spread "…" › `Delete`, then "…" › `Settings` → no toast over Settings, Back → no toast, the spread stays deleted; sample trip skipped, Settings opened while `91 photos from Thailand, summer 2026` stands → gone, and gone after the return.

## Done when

M341 holds in e2e at 1440 × 900 (paint at the old toast box: Settings on top, no toast in the hit stack), 0 toasts after Settings closes, spread cells unchanged; Settings' own toast still shows (`polka-settings.spec.ts` L4). typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green.
