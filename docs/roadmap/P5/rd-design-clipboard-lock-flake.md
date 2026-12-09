# rd-design-clipboard-lock-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-clipboard-lock-flake
Status: done

## Scope

Bug (flaky e2e, redesign stage rd-design, kit only, `uikit/next/`): `e2e/kit-next-design-clipboard.spec.ts` "an empty frame and a text frame leave without a toast; a locked frame stays" misses `This frame is locked` on `.pk-table-status` (#911 run 47813691747, #988 run 48194644527, shard 8/16). The CI trace shows the cause: the scenario `Locked frame` opens with the frame menu, which `useMenu` places two frames after mount; Esc came ~50 ms after the navigation, before the menu showed, reached the spread and let the hero's selection go, so Backspace had nothing to refuse (Inspector reads "Spread", no menu, no status).

- [x] `uikit/next/src/design/demo/useMenu.ts`: the scenario's menu owns Esc from the first frame; an Esc before it shows closes it (it does not come), the selection stays, the keys go to the table
- [x] e2e in `kit-next-design-clipboard.spec.ts`: page animation frames held, Esc + Backspace before the menu shows: the locked sentence shows, the hero stays selected, no menu, no toast (red on the old code, green after)
- [x] PR body lists every caller of the same path (`lockedWords`, `useLock`'s status, other notes on `.pk-table-status`, other scenario menus) as fixed or left out with a reason
- **Browser check:** open `frame-context-menu` scenario `Locked frame` and press Esc at once, then Backspace: the hero stays selected and the status line says `This frame is locked. Ctrl L unlocks it`
- **Done when:** the new test fails on the old `useMenu` and passes after; `e2e/kit-next-design-clipboard.spec.ts` passes 30/30 with `--repeat-each=30`; `e2e/kit-next-design-*.spec.ts` green
- **Hard nos:** no loosened test (no bigger timeouts, retries, sleeps); no edits in `uikit/src/**`, `masters/**`, `design/DesignSurface/**`, `design/demo/state.ts`, `DesignDemo.tsx`, `cover/**`
