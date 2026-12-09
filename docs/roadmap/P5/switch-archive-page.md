# switch-archive-page

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item switch-archive-page
Status: done

Item SW7 of the redesign program's stage `switch` (Designer Spec `shared/design/switch-1/spec.md`, addendum to
`switch/spec.md`). Depends: SW1 `switch-archive-freeze` (#1003) merged. Kit only, the new tree; `Prod changes: none`.

## Scope

- [ ] The new kit gets a real `#/archive` page (title `Archive, Polka UI kit`, `main[data-page="archive"]`): `h1`
      `Archive`, a lead that names the day the copy was frozen (`9 Dec 2026`), four doors into the frozen old kit
      (`./archive/index.html` + `#/`, `#/demo`, `#/full/personal-site`, `#/guide`), each a picture and an `OutLink`
      with `target="_blank" rel="noopener"`, and a foot. Files: `uikit/next/src/kit/ArchivePage.tsx`,
      `ArchivePage.css` (Spec 3.2, 3.3), four JPEGs in `uikit/next/public/shots/archive/` byte for byte (Spec 3.4).
- [ ] Route, bar, title: `router.ts` `{ name: "archive" }`, `href.archive = "#/archive"`, `href.frozen(to)`; the bar's
      `Archive` entry is current on the page (`--tint-on`, 74 × 32 at x 322.83) and the phone button reads `Archive`;
      the bar entry, its menu row, the Components page's menu card and the index's `Open the archive` open the page in
      the same tab; the page opens at its top.
- [ ] `OutLink` gains an optional `rel` (default `noreferrer`, every present use unchanged).
- [ ] Credits: a second Photographs note for Dietmar Rabich's photograph (CC BY-SA 4.0) seen in two of the pictures;
      `shots/CREDITS.md` gets an `## archive` section.
- [ ] Tests: new `e2e/kit-next-archive.spec.ts` with the 10 checks of Spec section 5 (boxes at 1440, 900, 390 and
      320 within 0.5 px, pointer and focus states checked by paint, new tab, Back); the pins that read the old
      `../index.html#/` address and the Credits note are updated.
- **Browser check:** `/uikit/next/#/archive` at 1440 × 900 (no scroll, two columns of doors), 900 × 900 and
  390 × 844; hover a picture and Tab through the doors; a door opens the frozen page in a new tab.
