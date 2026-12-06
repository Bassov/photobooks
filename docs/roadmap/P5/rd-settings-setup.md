# rd-settings-setup

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-settings-setup
Status: done

## Scope

Redesign program stage `rd-settings`, item T8 (Owner 2026-12-05): setting hosting up in steps, steps 1 and 2 with their stops, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-settings` 4.3, 4.5 (`14c`, `50` fig 1, `51` figs 1, 2, 4) and the Designer spec `rd-settings` (§3 `SetupSteps`, `AddressField`; §4.4; §5 HS01–HS08; §6 T8; §7 T8). Owner decisions D8, D9, D10 (D10.9, D10.11). Uses rd-finish's `FailBlock`, the kit's `Select`, `TextField`, `Button`, `Link` read-only. Step 3, the fresh page and the links between the two ways are T9 (`rd-settings-setup-run`). `pages/rd-settings.ts` is untouched (the `settings-hosting-setup` page lists its scenario files; the screen stays not built until T10).

- [ ] `SetupSteps`: an `<ol aria-label="Set up hosting">` of steps between hairlines, 46 tall closed (number 13.5 / 600 or the tick, title 14 / 600 / 20); done: the short title, the result at the right in 12.5 `--ink-2` with an ellipsis, `Change` 44 wide 12 px after it; to come: `--ink-3` 500; the open one `aria-current="step"`, its body 388 wide at +32, 6 under the title, parts 12 apart
- [ ] Step 1 (272.83 open): the sentence, `Create a setup token` and `No Cloudflare account? Sign up` (both leave), `Setup token` over its password field, its line, the foot `Sent to Cloudflare through Polka. Never kept.` and `Continue` (off until a token of the right shape); wrong token: the field's message; checking: `Continue` busy, the field read only; refused: the fail block over the foot; R2 off: the stop (57.25) with `Turn on R2` and `Check again` 10 under, 24 in
- [ ] `AddressField` and step 2 (207.48 open): the first part 132 wide in the code face, the full stop, the domain `Select` 236; the two lines under follow the typing; wrong: `Use a–z, 0–9 and hyphens, like books.`; the foot and `Set up hosting`; no domain: the stop (93.5) with `Add a domain`, `Buy a domain`, `Check again`
- [ ] `Change` on step 1 opens it again with the token field empty; step 2 keeps what was typed
- [ ] `demo/hosting.ts`: the setup way (`token → checking → address | refused | r2off`, `address | nozone`), a scenario named for a failure fails once; scenarios HS01–HS08 under `settings/scenarios/settings-hosting-setup/`
- **Browser check:** `/uikit/next/#/full/settings-hosting-setup?scenario=Not connected` at 1440 × 900: steps at 183.13, 272.83 / 46 / 46; `?scenario=Choose the address`: step 2 207.48, fields 132 and 236; `?scenario=R2 is off`: the stop 57.25, commands 24 in; `?scenario=No domain`: the stop 93.5
- **Done when:** `e2e/kit-next-settings-setup.spec.ts` green: HS01–HS08 (the boxes above, sizes ≤ 0.5 px, colours exact, visibility checked once by paint; `aria-current`; `Change` empties the token); no pin of `kit-next-index.spec.ts` / `kit-next-pages.spec.ts` moves; existing `e2e/kit-next-settings-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
