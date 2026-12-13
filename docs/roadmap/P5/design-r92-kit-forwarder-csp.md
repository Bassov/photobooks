# design-r92-kit-forwarder-csp

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r92-kit-forwarder-csp
Status: done

Round 92 M275 (Designer parity `switch` NOT PASS, Spec `switch` 2.1 row 4). On the deploy
`/uikit/next/#/feature/kit-sample?scenario=x` shows a blank page instead of forwarding to `/uikit/`: the
`script-src 'self'` header from `public/_headers` blocks the inline script in `uikit/public/next/index.html`.
Locally the e2e server sends no such header, so `e2e/kit-next-tree.spec.ts` passed. `public/_headers` stays as is.

## Scope

- [ ] `uikit/public/next/forward.js`: the one line `location.replace("../index.html" + location.search + location.hash)`.
- [ ] `uikit/public/next/index.html`: the inline script becomes `<script src="./forward.js"></script>`; title and
      `<noscript>` stay.
- [ ] `scripts/assert-uikit-in-dist.mjs` `checkForwarder`: no `<script>` without `src`, `next/forward.js` exists;
      unit tests in `scripts/assert-uikit-in-dist.test.mjs`.
- [ ] e2e `e2e/kit-next-tree.spec.ts`: the forwarder tests serve `/uikit/` documents with the CSP line read from
      `public/_headers` and expect no console error; three addresses, Back, `file://`.
- **Browser check:** the e2e spec (Playwright, `/uikit/next/` with the deploy CSP).

## Done when

- With the `_headers` CSP applied, `/uikit/next/`, `/uikit/next/#/feature/kit-sample?scenario=x` and
  `/uikit/next/?a=1#/demo` each end at the same address under `/uikit/` with 0 console errors; Back returns to
  the page before.
- The forwarder still works from `file://`.
- `assert-uikit-in-dist` fails on an inline forwarder script (unit test proves it).
