# demo-walk-every-control

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-walk-every-control
Status: done

## Scope

- [ ] Owner 2026-12-10 (demo review `TASKS.md` "The traps" and the addendum; talk on 11 Dec 2026): a check that
      walks every place of the new kit's `#/demo` and presses every enabled control there (buttons, menu and select
      rows, switches, segmented controls, sliders, tabs, the top bar's `…` rows and the frame menu's rows). A
      control is alive when the page outside its own widget changes (DOM, aria state, the place, a field's
      value); React Aria's hover / focus / press marks do not count. Test only: no `uikit/**` or `src/**` change.
      New `e2e/kit-next-demo-walk-every-control.spec.ts` (one test per place) and `e2e/fixtures/demoWalk.ts`.
      Dead controls that an open PR fixes are listed in `KNOWN_PENDING` (`pr`), the rest in `FOUND` (the
      backlog, in the PR body with file:line and the expected behaviour), quiet-by-design ones in `AT_REST`; an
      unlisted dead control fails the place.
- **Browser check:** the new spec at 1440×900 is green on main with the three lists; the PR body has the
  backlog table and the number of controls pressed per place.
