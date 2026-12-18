## Proposal

Roadmap: `docs/roadmap/P5/design-r102-crop-place.md`. UI ref: kit `#/full/photos-in-design`.

### Scope out

- Arrange's crop (`SpreadHost`).
- The cover's `Replace photo…`.
- Kit, `select/**`.

### Delta / Risk

- e2e locks: empty (no line before crop or after Esc), happy (sentence painted; tile places), interact (wheel, corner hold, 160 %, Esc keeps the pick).
- The tray shows itself: the panel spec drops its `Show photos` click.
