# design-r91-site-late-error

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r91-site-late-error
Status: done

Round 91 M274 (Designer parity rd-demo-book-1 p3 NOT PASS; hand-off 4.6, 4.7). When the kit's `site-lightbox / A photo
that did not load` is left within ~100 ms of opening, the lost pictures' `error` arrives after the site has left;
`shelf/site/arrive.ts` notes the forced failure again for the set `shelf/Site/SiteMount.tsx` already forgot, and the
toast `Photos did not load` stays for the whole document. Designer decision (M268): "a failure forced by a scenario is
forgotten when that scenario leaves; a real failure stays by address (Spec 4)".

## Scope

- [ ] `uikit/src/shelf/site/arrive.ts`: the forced set is tied to the mount's lifetime: `leave(forced)` marks the set
      left and forgets its failures; a forced picture's `error` for a left set notes nothing (no timers or delays).
- [ ] `uikit/src/shelf/Site/SiteMount.tsx`: the mount's cleanup calls `leave(failed)`.
- [ ] Unit: `arrive.test.ts` covers a forced `error` after the leave; a real failure is still noted by address.
- [ ] e2e: `e2e/kit-next-r91-site-late-error.spec.ts`.
- **Browser check:** the new e2e spec (Playwright, kit `#/full/...` pages).

## Done when

- For delays 0, 10, 25, 40, 60, 80, 100 ms after opening the scenario, the page left to (`cover-editor / Cover`,
  `spread-list-panel / Book`) equals itself opened fresh (failed count, toasts), one document per delay and four
  passes in one document.
- The M273 checks (`e2e/kit-next-r90-site-lost.spec.ts`) still pass; a real network failure still stays by address
  until `Try again`.
- The editor's own `did not load` scenarios are unchanged (the Picture hold path is not touched).
