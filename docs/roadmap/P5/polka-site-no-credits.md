# polka-site-no-credits

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-site-no-credits
Status: done

## Scope

A site with no photo credits (`credits: false`, the product's published site) still wrote the hidden `Photo credits`
button and the sample's credits sheet ("Nora Vale is not a real person…") into its DOM (review of #1262, #1191).

- [ ] `uikit/src/shelf/site/page.ts`: `PageOptions.credits?: boolean` (default `true`: the kit's sample shelf keeps
      its sheet); `false` writes neither the button nor the sheet, and the footer's logo is the plain one, as in
      `noScriptMarkup`.
- [ ] `uikit/src/shelf/site/shelf.ts`: `mountShelf` passes `credits: opts.credits !== false` to `pageMarkup`; every
      reader of `.ps-credits-btn`, `.ps-credits-x`, `.ps-sheet` copes with them absent (no throw, no listener on null).
- [ ] `src/shelf/mountSite.ts` already passes `credits: false`; `mountSite.test.ts` asserts the button and the sheet
      are absent and the sheet's sentence is not in the page.
- **Browser check:** kit `#/full/personal-site` credits scenario (21-credits) unchanged: `e2e/kit-next-shelf-*.spec.ts`.

## Done when

- `pageMarkup(owner, { credits: false })` holds no `ps-credits-btn`, no `ps-sheet`, no `Nora Vale is not…`; the
  default call is unchanged (kit page snapshots byte-equal).
- A mounted catalog site has no credits button or sheet; the shelf still mounts and opens a book.
- The kit's credits scenario stays green.
