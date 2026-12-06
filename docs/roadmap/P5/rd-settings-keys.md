# rd-settings-keys

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-settings-keys
Status: done

## Scope

Redesign program stage `rd-settings`, item T6 (Owner 2026-12-05): the Hosting section's "keys" way, not connected, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-settings` 4.1, 4.3, 4.4 (`14d`, `50` figs 3, 5) and the Designer spec `rd-settings` (§3 page commands, `OutLink`, `FormFoot`, the fail block, `HelpCard`, `CopyBlock`; §4.2, §4.4; §5 HK01–HK07; §6 T6; §7 T6). Owner decisions D8, D9, D10 (D10.9). Uses rd-finish's `FailBlock` and the kit's `Button`, `Spinner`, `Link`, `TextField`, icon `out` read-only. `pages/rd-settings.ts` is untouched (the screen stays not built until T10; the `settings-hosting` page is built by its scenario files).

- [ ] Page commands at 28 in yellow: `Connect` off (`--yellow-off`, words `rgba(18,19,17,.42)`) until five right values, on (`--yellow`), busy (`Checking…` 105 wide, the ring)
- [ ] The key form: `Account ID`, `Bucket`, `Access key ID`, `Secret access key`, `Site address` with their placeholders and lines; IDs, bucket and key in `--font-code` 12; the secret an uncontrolled password field read from the page on `Connect`, never in state, gone with the form once connected (a failed check leaves it in the field, as `14d` draws it); read only while checking
- [ ] Wrong shapes (`FORMAT`) checked when a field is left, the message in the line's place; an account's endpoint address gives its ID, `https://` is added to a domain; a path or an `r2.dev` address has its own sentence
- [ ] `demo/hosting.ts`: `none (way "keys") → checking (1500 ms) → connected | failed`; a scenario named for a failure fails once; six reasons (`WHY`): `key`, `denied` outline the two key fields, `bucket` account and bucket, `cors` marks step 3 of the card, `offline`, `timeout` nothing; an outline goes when its field changes
- [ ] The failure through rd-finish's `FailBlock` 16 under the rows, `FormFoot` 12 under it (14 under the rows otherwise), the link `Set up automatically instead` 16 under the foot
- [ ] `HelpCard` (392 × 488.44 at 1440): `How to get the keys`, five steps, step 3 holding `CopyBlock` (352 × 155.38, `Copy` → `Copied` for 2000 ms, no shift; the unbroken text copied), the `OutLink` `Cloudflare’s page about R2 tokens`
- [ ] Scenarios HK01–HK07 under `settings/scenarios/settings-hosting/`
- **Browser check:** `/uikit/next/#/full/settings-hosting?scenario=Check failed` at 1440 × 900: rows at 183.13, 259.72, 297.72, 335.72, 412.31; the fail block at 478.11, the foot at 529.23, the link at 573.23; the card 848, 132, 392 × 488.44 with the block to copy 352 × 155.38; at 900 wide the card 204, 616.83, 420 × 470.31
- **Done when:** `e2e/kit-next-settings-keys.spec.ts` green: HK01–HK07 (the rows, fail, foot, link, card and block numbers above; `Connect` off / on / busy; outlines per reason, six; `Copied` 2000 ms with no shift under `page.clock`; the secret not in the DOM once `Connect` has connected), the window 900 case; numbers from `measure.json` (`14d`, board `50`), sizes ≤ 0.5 px, colours exact, visibility checked once by paint; no pin of `kit-next-index.spec.ts` / `kit-next-pages.spec.ts` moves; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
