# design-r118-carry-back-fade

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r118-carry-back-fade

## Scope

- [ ] **M335** (Designer parity rd-prod-w2 p4): a carried photo goes back to where it came from. Arrange's carry line (`FROM_FRAME` / `FROM_TRAY`) must start its fade at the release or the key, as in the kit's `useCarry` (`statusOut`). Today it waits for the ~240 ms flight back first. Prod today: the last frame with the line is at +475–507 ms, for a frame's photo released over the table, a frame's photo released over its own frame, Esc with the photo in hand, and Esc on a tray photo. The kit: opacity ≈0.79 at +60 ms, last frame at +225–241 ms. Reduced motion behaves like the existing carry fade (M325). Fix: the shared `goBack` in `spread/useCarry.ts` ends the store's carry as the flight starts, so `CarryStatus` fades at once. The hand still flies back and settles after the flight.
- Keep as they are: a tray photo released over nothing (+275), the swap and the tray drop (+214–231), and the M323 / M325 numbers.
- **Callers of `goBack`:** listed in the PR body (fixed or left out, each with a reason).
- **Done when:** M335 holds in e2e at 1440 × 900 for a release over the table and for Esc (line opacity < 1 by +120 ms, gone by ≈+260 ms, ≤ 300 ms under load). M323 and M325 are unchanged. typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green.
- **Browser check:** e2e `polka-crop-place` "M335 …", plus "M323 …" and "M325 …" unchanged.
