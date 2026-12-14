# polka-cover-font-file

Tag: prep
Milestone: P5
Title: Bug: /next-roadmap-item polka-cover-font-file
Status: done

## Scope

`[prep]` P38b of `rd-prod-w5` (spec §4 P38b, §10; rd-cover-1 4.9.5), after gate P38a
(`polka-cover-fonts`, PASS). A person's own title font, kept beside the book (`books/<id>/<file>`), reaches the
cover PDF. No UI (the picker and list are P38c). D8 override: no interface size. D9: the built-in faces stay as
they are.

- [ ] M1 `cover.style.titleFontFile = { name, file }` with the kit's sample `Lato-Regular.ttf` beside the book:
      the cover PDF embeds it (parsed in a test) and the title is set in it.
- [ ] M2 the file missing → the finish check row says `gone`; bytes not a font or a failed read → `unread`; the
      PDF still builds, the title in the built-in face, and the result says why.
- [ ] M3 a book with no `titleFontFile`: the PDF bytes equal main's; the existing pdf and schema tests unedited.
- [ ] M4 the schema keeps `titleFontFile` and the book's added fonts (`cover.fonts`) through write → read; a book
      without them is byte-equal after save.
- **Browser check:** none (core print and store only; no UI). Unit tests parse the produced PDF.

## Done when

- M1–M4 as unit tests; `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; `stryker:diff` on the changed files.
