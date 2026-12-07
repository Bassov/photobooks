# rd-settings-r53-forms

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-settings-r53-forms
Status: done

## Scope

Redesign program stage `rd-settings`, round 53 (Designer parity 2026-12-07, NOT PASS), kit only, new tree `uikit/next/` only. Musts M176, M177 and M183 of `shared/design/rd-settings-parity.md`; design: Studio hand-off `rd-settings` 4.1, 4.3, 4.5, mock-ups `14`–`14h`, boards `50` and `51`. Owner decisions D8, D9, D10.9 / D10.11 stand.

- [x] M176: the Settings bar's back button from the editor reads `Back to the book` (hand-off 4.1); `Settings` stands at x 167; from Start it stays `Books`. The editor's own `Whole book` back button is unchanged (the label is passed from Settings)
- [x] M177: while a form is checked (HS02 `Checking the token`, HK04 `Checking`) `Create a setup token` and the link under the form stay at rest (ink, ground .07); only the kept key's check (HK09, `50` fig 2) turns the other two commands off
- [x] M183: HS06 `Choose the address` opens with the address's first part in hand (focus, `--surface`, 1.5 px ink ring), as step 1's check leaves it
- **Browser check:** `/uikit/next/#/full/settings-hosting-setup?scenario=Choose the address`: the first part is focused with its ink ring; `Back to the book` at the bar's start
- **Done when:** `e2e/kit-next-settings-r53-forms.spec.ts` checks the three Musts (the ring by clipped screenshot pixels); every `e2e/kit-next-settings-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
