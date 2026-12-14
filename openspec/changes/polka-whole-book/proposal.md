## Proposal

Roadmap: `docs/roadmap/P5/polka-whole-book.md`. UI ref `uikit#/feature/spread-list-panel`.

### Scope out

- Spread carry, gap line, 120-page scroll budget (next item of lane `plan`, P11c).
- Opening cover / endpaper cells; Shuffle (stays off); masters `above` / `tag` (no `slots/Masters.tsx`).

### Delta / Risk

- Observables: empty = one spread left, Delete does nothing; happy = 20-page cells at the kit's rects; interact = Delete →
  `Pages 6–7 deleted` + `Undo`; scroll only inside `.pk-flatplan`.
- Security: thumbs via existing `getThumbUrl` (no new object URLs).
