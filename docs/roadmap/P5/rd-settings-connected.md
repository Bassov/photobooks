# rd-settings-connected

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-settings-connected
Status: done

## Scope

Redesign program stage `rd-settings`, item T7 (Owner 2026-12-05): the Hosting section with a key that is kept, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-settings` 4.3, 4.4 (`14e`, `14f`, `50` figs 2, 4, 6) and the Designer spec `rd-settings` (§3 `KeyState`, the read rows, page commands, the questions; §4.4; §5 HK08–HK12; §6 T7; §7 T7). Owner decisions D8, D9, D10 (D10.9). Uses rd-finish's `ResultList` row and `FailBlock`, and the kit's `Dialog`, `Button`, `Link` read-only. `pages/rd-settings.ts` is untouched (the `settings-hosting` page lists its scenario files; the screen stays not built until T10).

- [ ] `KeyState`: rd-finish's check row 40 tall between hairlines (41 with the lower one), the tick, `Connected` in 600 13.5, `Checked today at 14:02` at the right in 11.5 `--ink-2`; a kept key that failed: rd-finish's fail block in its place (82.25 with a two-line reason), the kept key's sentence and `Checked a minute ago.`
- [ ] The connected page: five read rows (`Site address` a link that leaves, `Bucket`, `Account ID`, `Access key ID` `…9f2c`, `Secret access key` `Kept on this computer, never shown` quiet), then `Check again`, `Replace key…` and `Forget key…` at the column's right edge; no card
- [ ] `Check again`: busy (`Checking…`), the other two off; connected → focus on `Check again`; failed → focus on `Replace key…`
- [ ] `Replace key…`: the form with account, bucket and address filled, the two key fields empty, the caret in `Access key ID`, `Cancel` before `Connect`, the card, no link under; `Cancel` goes back unchanged; a new key connects
- [ ] `Forget key…`: the loss dialog `Forget the hosting key?` (400 × 199.5, `Forget key` ink); `Forget key` returns to the way the key was made, the form empty, focus on the first field
- [ ] `demo/hosting.ts`: the connected state (`connected → checking → connected | failed`, `replace`, `forget`); scenarios HK08–HK12 under `settings/scenarios/settings-hosting/`
- **Browser check:** `/uikit/next/#/full/settings-hosting?scenario=Connected` at 1440 × 900: the row 183.13 / 40, read rows from 230.13 every 30, commands 394.13, `Forget key…` ending at 808; `?scenario=Re-check failed`: the fail 82.25 at 183.13, rows from 271.38, commands 435.38; `?scenario=Forget key`: the dialog 520, 350.25, 400 × 199.5
- **Done when:** `e2e/kit-next-settings-connected.spec.ts` green: HK08–HK12 (the boxes above, sizes ≤ 0.5 px, colours exact, visibility checked once by paint; Replace's caret; the dialog; Forget returns to the way); no pin of `kit-next-index.spec.ts` / `kit-next-pages.spec.ts` moves; existing `e2e/kit-next-settings-*.spec.ts` and `kit-next-finish-*` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
