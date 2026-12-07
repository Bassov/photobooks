# rd-design-inspector-several

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-inspector-several
Status: done

## Scope

Redesign program stage `rd-design`, item D13 (Owner 2026-12-05): the inspector for several frames and for a locked frame in Design, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-design` 4.1 (locked), 4.3 (several), `05d`, `08`, `08c`, `38`; the Designer spec `rd-design` (§3 rows AlignSection, DistributeSection, OrderSection; §5 IN10, IN11; §6 D13; §7 D13); addenda `rd-design-1`, `rd-masters-1` 4.3. Owner decisions D8 (no interface size), D9 and D10. Depends on D9 rd-design-inspector-frame and D8 rd-design-several. Wiring the sections into Design's own demo (`DesignDemo` `SeveralPanel`) is a follow-up of the live rd-design-text lane.

- [ ] `AlignSection`: six buttons in 268 × 30, the section 79 tall; `DistributeSection`: two in 96 × 30, 79 tall; `OrderSection`: four in 136 × 30, `layers 3–5 of 6` mono 11.5 `--ink-2` 10 px after, the `Lock` row; 115 tall
- [ ] Several, one locked: `1 of 3 locked` 11.5 `--ink-2` ending 8 px before the Lock switch; the switch is on only when all are locked and then unlocks all; Align, Distribute and the arrows leave the locked frame where it is
- [ ] A locked single frame: X, Y, W, H and Angle off (their words `--ink-3`), header `Page 7, locked`
- [ ] Scenarios `inspector` IN10 `Locked`, IN11 `Several, one locked` (one file, by glob)
- [ ] `e2e/kit-next-design-inspector-several.spec.ts`
- **Browser check:** `/uikit/next/#/full/inspector?scenario=Several%2C%20one%20locked` at 1440 × 900: `3 frames`, `2 photos, 1 empty`; Align, Distribute, Order with `layers 3–5 of 6`, `1 of 3 locked` beside the switch (off); a click on it locks all, a second unlocks all. `?scenario=Locked`: `Page 7, locked`, the five fields off, Lock on.
- **Done when:** `e2e/kit-next-design-inspector-several.spec.ts` green at 1440 × 900 for every §6 D13 check and IN10/IN11 (≤ 0.5 px), with one paint check (the off fields' words and the count's pixels in `--ink-3` / `--ink-2`); existing `e2e/kit-next-design-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
