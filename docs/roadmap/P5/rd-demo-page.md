# rd-demo-page

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-demo-page
Status: done

## Scope

Redesign program stage `rd-demo`, item X3 (after X2 `rd-demo-strip`): the product's window under the demo's strip
on `#/demo` of the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-demo` 4.2 (the
address, the window) and 4.6 (the cross-fade), the Designer spec `rd-demo` 2, 4.2, 4.4, 6 X3, 7 X3. Owner decisions
D8 (no interface size), D9, D10.11. Not here: any join between stages (X4–X12), the window's own overlays and sizes
(X4 `kit/win.ts`), the gathering (X12), the widths sweep (X13).

- [x] `demo/Product.tsx` + `demo/parts/*`: the product's window under the strip draws the whole screen the session
      names; each place mounts its stage's existing demo component, imported as is, from a `start` made of the
      session (no joins)
- [x] Cross-fade between whole screens: both parts stacked for `--t-move` (240 ms, `--ease-out`), the old one
      `inert`; a cut under reduced motion and `still=1`
- [x] The address: `#/demo` opens where the session is, or on the first run; `#/demo?scenario=<place>` jumps once
      and is rewritten to `#/demo` (`history.replaceState`, keeping `still=1`); `&still=1`, `&note=<key>`; a kit page
      and Back returns to the same place; tab title `Demo, Polka UI kit`
- [x] `kit/FullPage.tsx`: `#/full/demo` draws `Product` alone, the same session, no strip
- [x] `kit/IndexPage.tsx`: `Open the demo` enabled, leads to `#/demo` (tracker Round 51 "`Open the demo` off until
      rd-demo" ends here)
- **Browser check:** `/uikit/next/#/` press `Open the demo`; pick each of the eleven places in the select; open
  `Its page in the kit` and Back; press `Full view`.
- **Done when:** new `e2e/kit-next-demo-page.spec.ts` green: `#/demo` opens on the first run
  (`data-place="First run"`); each `?scenario=` sets `data-place` and `data-screen` and leaves `#/demo` in the
  address; a kit page and Back: the same place; reload: the first run; title `Demo, Polka UI kit`; `Full view` →
  `#/full/demo`, no strip, same place; `Open the demo` enabled and leads to `#/demo`; cross-fade: two parts for
  240 ms, one under reduced motion; each of the eleven places mounts with no page errors.
  `e2e/kit-next-index.spec.ts:286-288` moves to enabled; `e2e/kit-next-demo-strip.spec.ts` and the other
  `e2e/kit-next-*` stay green; the old kit is untouched.
