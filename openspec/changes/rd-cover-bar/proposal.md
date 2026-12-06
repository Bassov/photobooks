## Proposal

Roadmap: `docs/roadmap/P5/rd-cover-bar.md`. UI ref: Studio `11`; spec `rd-cover` §3, §6 C3; addenda `rd-cover-1`, `rd-cover-2` §6.

### Scope out

- Text, photo, no-photo designs, endpapers, Book settings (C4–C11).
- Font files (C16–C20): `Add a font file…` drawn, inert.

### Delta / Risk

- One edit outside `cover/**`: `Flatplan.tsx` reads the cover from a context. No page-level H/V scroll; the font list is the only scrollport, and only when it overflows.
