# rd-settings-setup-run

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-settings-setup-run
Status: done

## Scope

Redesign program stage `rd-settings`, item T9 (Owner 2026-12-05): step 3 of setting hosting up with its run, the failed row, the fresh page after a finished setup and the two links between the ways, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-settings` 4.3, 4.5 (`51` figs 3, 5, 6) and the Designer spec `rd-settings` (§3 the run's rows, `KeyState`; §4.4; §5 HS09–HS12; §6 T9; §7 T9). Owner decisions D8, D9, D10 (D10.9, D10.11). Uses rd-finish's `CheckList`, `CheckRow`, `FailBlock` and the settings `KeyState` read-only. `pages/rd-settings.ts` is untouched (the screen stays not built until T10).

- [ ] Step 3 `Set up` (267 open while it runs): six rows of the check list at 13 / 500, 29 tall (`Create the bucket pb-photos-example-com`, `Allow uploads from Polka`, `Connect photos.example.com`, `Create a key for this bucket only`, `Test an upload`, `Delete the setup token`); done: the tick; in hand: the ring, 500; to come: the 4 px dot, `--ink-3`; foot `Keep this page open. It takes about a minute.` with no button; the link to the keys is not shown while it runs
- [ ] The run under the kit's clock: each row 1200 ms, then the fresh page; a scenario named for a moment opens there, stands 3 s, then runs on
- [ ] Failed (332.97 open): row 3 with the triangle and 600, its reason under it (12.5 `--ink-2`, 24 in, `role="alert"`); foot `The steps that are done are kept. Trying again goes on from this one.`, `Cancel` (back to step 2), `Try again` (goes on from row 3); step 2 has `Change` again; the failure happens once
- [ ] The fresh page (305.38 with both notes): the connected page with `Set up a minute ago` in the row, the note `The address is new: it can take a few minutes to start working.` 24 in under it, and only with `tokenLeft` the second line about the setup token
- [ ] The two links: `Already have a bucket? Enter its keys yourself` 16 under the steps opens the key form; the key form's `Set up automatically instead` opens step 1
- [ ] Scenarios HS09–HS12 under `settings/scenarios/settings-hosting-setup/`
- **Browser check:** `/uikit/next/#/full/settings-hosting-setup?scenario=Setting up` at 1440 × 900: rows 29 from 131 below the steps' top, six of them, row 3 in hand; `?scenario=Setup failed`: the reason under row 3, `Try again`; `?scenario=Set up`: the fresh page 305.38
- **Done when:** `e2e/kit-next-settings-setup-run.spec.ts` green: HS09–HS12 (rows 29, six rows, the run to the fresh page under `page.clock`; the failed row and its reason; `Try again` goes on from row 3; the two notes; both links land on the other way; sizes ≤ 0.5 px, colours exact, visibility checked once by paint); no pin of `kit-next-index.spec.ts` / `kit-next-pages.spec.ts` moves; existing `e2e/kit-next-settings-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
