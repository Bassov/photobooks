# design-r88-demo-wait-fail

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r88-demo-wait-fail
Status: done

Round 88 of the redesign program (phase K, kit only, new tree `uikit/next/src`), from Designer parity rd-demo-book-1 p1 (2026-12-13, NOT PASS): Musts M267 and M268. Hand-off `rd-demo-book-1.md` 3 (row "First run's loose prints") and 4.6; Spec 4. Designer decision: a failure forced by a scenario is forgotten when that scenario leaves; a real failure stays by address.

## Scope

- [ ] M267: `start/demo/FirstRunDemo.tsx` holds the photo trouble toast (`usePhotoTrouble`) in First run's toast queue, so the empty book's three loose prints that did not arrive bring the one toast `Photos did not load` with the book's texts, `Try again` and `online` behaviour
- [ ] M268: `core/arrival.ts` tells a failure forced by a hold (`failHeld`) from a real one; `ui/Picture/Picture.tsx` `PictureHold` forgets the addresses it forced when it leaves (`forgetHeld`); a real failure (an `error` of a request) stays by address
- **Browser check:** `/uikit/next/#/full/spread-list-panel?scenario=Photos%20did%20not%20load`, then (no reload) `#/components/picture-wait`: `There`, `Tile there`, `Placed, there` are there, as in a fresh document; `#/demo` with picture requests aborted: one toast `Photos did not load`

## Done when

- First run with its picture requests failing (route abort): exactly 1 toast `Photos did not load`; `Try again` and `online` act as in the book; with requests working: 0 toasts
- In one document, after `spread-list-panel / Photos did not load`: components `picture-wait`, `spread-list-panel / Book`, `recents-home / Cover arriving`, `tray-photos / Photos arriving` each equal the same page opened fresh (`data-pic` counts and toasts)
- A real network failure still stays by address after leaving and returning to a scenario (pinned)
- Checks in `e2e/kit-next-demo-wait-r88-fail.spec.ts` (toast paint by `elementsFromPoint`)
