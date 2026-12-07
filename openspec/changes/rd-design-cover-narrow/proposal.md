## Proposal

Roadmap: `docs/roadmap/P5/rd-design-cover-narrow.md` (scope / Done when / Browser). UI ref: `uikit#/feature/design-cover-narrow`.

### Scope out

- Crop (D20) and the widths pages (D22); `uikit/src/**`, `src/**`, `cover/**`, `EditorFrame`, `Inspector.css`.
- Interface size (Owner D8): no `?ui=`, no zoom of the interface.

### Delta / Risk

- Observables: DV01/DV02 rd-cover's screen with no inspector (paint) and the switch on Design; DV03 a spread brings it back; DV04/DV05 inspector 300 and the bar in the table; IN12 `I` toggles a 1440 table; IN13 the header stays while `.pk-insp-body` scrolls. No page-level scroll; the only scrollport is the inspector's body.
- Shortcuts sheet grows to 35 rows (spec 4.12): the sheet's pinned boxes move.
