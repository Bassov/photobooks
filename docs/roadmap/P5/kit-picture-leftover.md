# kit-picture-leftover

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item kit-picture-leftover
Status: done

## Scope

Designer decision (rd-demo-book-1 p4 parity; Spec 2.2 "a place at rest holds one picture"): after `spread-list-panel / Photos did not load` or `tray-photos / Photos did not load`, `cover-editor / Cover` kept `91-160.webp` under the arrived `91-1600.webp` in its three design tiles. `Picture` drops its narrower file only on the main `img`'s opacity `transitionend`. After a forced failure is forgotten, the main `img` is a new element (its key leaves `f<round>`). If the first `load` of that address notes it there before the new element's first style, the element starts at opacity 1: no transition runs, so no `transitionend`, and the narrower file stays.

- [x] `uikit/src/ui/Picture/Picture.tsx` (+ unit test): a picture there that is not still ends its fade when, two frames on, no animation runs on its element, or when its opacity transition is cancelled; the narrower file then leaves. One change for every `Picture` caller.
- [x] Unit test: failed → `retry` → big file loaded with no fade run → one `img`; a running fade keeps the narrower file until `transitionend`; `transitioncancel` drops it.
- [x] e2e `e2e/kit-picture-leftover.spec.ts`: each failed-load scenario, then `cover-editor / Cover`; each design tile holds one `img` (`91-1600.webp`) at opacity 1 at rest.
- **Browser check:** the Designer's p4 probe (Cover → each scenario → Cover, fade on) prints `under pictures: []` for both scenarios on this branch's `uikit/dist`.
- **Done when:** the unit tests and the new e2e pass; existing kit e2e that use Picture stay green.
- **Hard nos:** only `uikit/src/ui/Picture/**` and the new e2e; no edits under `uikit/src/design/**`, `uikit/src/finish/**`, `uikit/src/shelf/**`, `uikit/src/settings/**`, `src/**`.

## Done

Fixed in `Picture.tsx`, one change for every caller (the Cover design tiles, faces, prints, tiles, site). The leftover did not reproduce locally, neither on main nor on the pre-#1099 Picture (it is a timing race); the unit test drives the cause (no animation runs), and the e2e and the probe guard the scenarios.
