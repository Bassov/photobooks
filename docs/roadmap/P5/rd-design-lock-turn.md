# rd-design-lock-turn

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-lock-turn
Status: done

## Scope

Redesign program stage `rd-design`, item D6 (Owner 2026-12-05): the locked frame and the turned frame in Design mode of the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-design` 4.1 (`05d`, `37` 1.4), `rd-design-1` and `rd-masters-1` 4.3; the Designer specs `rd-design` (§3 row `LockMark`, §4.1 Locked and Turned, §5 FH05, FH06, §6 D6, §7 D6), `rd-design-1` (§7 D6 changed: the state's angle at every change, no transition; its D6 check) and `rd-masters-1` (§4.3, §5 FH18, FH19, §6 D6). Owner decisions D8 (no interface size), D9 and D10. The inspector's Lock switch and Angle field (D9, D11's lane), turning from the page (D23), several frames with one locked (D8) and the frame menu (D14) are not in this item.

- [x] `LockMark`: 20 × 20, radius 6, ink, the 12 px lock in `--on-ink` (stroke 1.6); inside the top right corner (right − 26, top + 6) on a `line` set, outside on a short side (`sides`, `corners`: left 8 px right of the frame's right edge, top 2 px above its top), in the frame's own axes; shown while the frame is selected or under the pointer, never at rest
- [x] A locked frame: the 2 px line and no handles; a drag, an arrow and Del leave X, Y and the frame, and the status line says `This frame is locked. Ctrl L unlocks it` (`Ctrl L` 600 ink) for 2.5 s; `Ctrl L` locks and unlocks the selection
- [x] A turned frame: the state's angle turns the photo, the line, the handles and the lock about the frame's middle (`rotate`, no transition on `transform`); Angle 4 gives `matrix(0.997564, 0.0697565, -0.0697565, 0.997564, 0, 0)`
- [x] Scenarios FH05 `Locked`, FH06 `Turned 4°`, FH18 `Small and locked`, FH19 `One short side, turned 8°` (`frame-selection-handles`)
- [x] `e2e/kit-next-design-lock-turn.spec.ts`
- **Browser check:** `/uikit/next/#/full/frame-selection-handles?scenario=Locked` at 1440 × 900: the hero selected with its 2 px line, no handles, the ink lock 6 px inside its top right corner and the sentence on the status line; drag the hero or press an arrow or Del: it stays, the sentence comes back for 2.5 s; `Ctrl L` unlocks it (eight handles, no lock), `Ctrl L` again locks it. `Turned 4°`: `s1` turned 4° with its photo, line and eight handles. `Small and locked`: the 40 × 16 mm photo with the lock outside its right edge. `One short side, turned 8°`: the same photo at 8° with four handles turned with it.
- **Done when:** `e2e/kit-next-design-lock-turn.spec.ts` green at 1440 × 900 for the D6 check lines of `rd-design`, `rd-design-1` and `rd-masters-1`, FH05, FH06, FH18 and FH19, ≤ 0.5 px, the lock mark checked by paint once; existing `e2e/kit-next-design-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
