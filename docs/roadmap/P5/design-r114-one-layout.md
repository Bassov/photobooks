# design-r114-one-layout

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r114-one-layout
Status: done

## Scope

- [ ] **M331** (Designer parity rd-prod-w3 p4): in Design, with nothing picked, on a spread where exactly one layout fits (pages 2–3 of the test book with five photo frames), `Shift ]` / `Shift [` change nothing and say `Only one layout fits these photos` on the table's status line (the kit's `useLayoutKeys` `ONLY_ONE`): 216 × 28 at y 68, 12.5/500 rgb(91, 95, 89), no bold part, gone with M319's timing (2.5 s, then a 240 ms fade). With no fitting layout (no photo frame, text only, four frames) the keys stay silent (Designer decision). M319's `Layout 2 of 5, Hero + grid` is unchanged.
- **Browser check:** e2e `polka-design-photos.spec.ts` M331: the five-frame spread says the sentence (box, colour, no `b`, painted on top, gone by 2.8 s); the four-frame spread shows no `.pk-status`.

## Done when

M331 holds in e2e at 1440 × 900; the M319 test is still green. typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green.

## Hard nos

No edits to `DesignHost.tsx`, `uikit/**`, `slots/Design.tsx`, `masters/**`, `cover/**`, `tray/**`, `spread/**`, `src/render/**`.
