# rd-settings-r53-values

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-settings-r53-values
Status: done

## Scope

Redesign program stage `rd-settings`, round 53 (Designer parity 2026-12-07, NOT PASS), kit only, new tree `uikit/next/` only. Musts M179, M180 and M181 of `shared/design/rd-settings-parity.md`; design: Studio kit.css `.k-factv code`, `.k-fld.is-secret.is-ph`, `.k-namefld`, mock-ups `14c`, `14e`, `14f`, boards `50` and `52`. Owner decisions D8, D9, D10.9 / D10.11 stand.

- [ ] M179: code values in read rows (bucket, account ID, `…9f2c`) stand where `14e` has them (266.13 / 296.13 / 326.13, not 0.9 px lower) in HK08–HK10, HK12, HS11, HS12
- [ ] M180: the placeholder of a secret field (`Paste the token` on `14c`, `64 characters` on `50` fig 6) is 12.5 px, not 13
- [ ] M181: the card's name field (Rename, New print shop) types with letter-spacing −0.01em (−0.16 px), as `52` fig 7
- **Browser check:** `/uikit/next/#/full/settings-hosting?scenario=Connected`: the code values sit on the label's line; `settings-print-shops?scenario=New print shop`: the name is set tight
- **Done when:** `e2e/kit-next-settings-r53-values.spec.ts` checks the three Musts (baseline y ±0.2, font-size 12.5 on both placeholders, letter-spacing −0.16 px at both cards); every `e2e/kit-next-settings-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
