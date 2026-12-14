# polka-cover-designs

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-cover-designs
Status: done

## Scope

`[prep]` P35a of `rd-prod-w5` (spec §2 R2 and R4, §4 P35a, §10; hand-off rd-cover-2 §4.1), with an openspec
proposal. Core only, no UI: P35b (the Cover bar) and P35p (the cover PDF) are the callers. Touches only
`src/core/schema.ts` (one optional field), the new `src/core/coverDesign.ts` and `src/core/coverTone.ts` with their
tests, a `setCoverStyle` test, `src/core/index.ts` (exports) and `src/core/cover.ts` (the three cover colour
constants: `check-css-tokens` exempts cover colours there as book content). D8 override: no interface size. D9: a
design never changes the title's face (the kit's `designFont` is not ported).

- [x] `cover.style.design?: 'photo' | 'cloth-photo' | 'type' | 'band'` (kit A, B, C, D). Absent: nothing is
      written on open (R4); `designOf(book)` reads `photo` when the front has a photo, else `type`.
- [x] `coverDesign.ts`: per design the front's photo, title and band boxes as fractions of the front board (kit
      `CoverFace.css` / `CoverFace.tsx`), the title's lines, size, line height and ink (kit `setTitle`,
      `titleCq`, `emWidth`, `titleColour`); the spine's type (55 % of its width, 11 px floor, capped by the
      front's title rule; kit `spineType`, `fitSpineType`) and its text held inside 90 % of the spine's length
      with `…` (Round 93 C1: one rule, in the core).
- [x] `coverTone.ts`: the kit's `tone.ts` (`luminance`, `contrast`, `lightOn`, `tintOf`, `wordsOn`, `INK`,
      `ON_INK`, `mixHex`) and the engine's `stampOn` (the cover's own text), tested on every row of the 4.1
      table.
- [x] `setCoverStyle { design }` stores the design; one undo step.
- **Browser check:** none (no UI; P35b draws the designs, P35p prints them).

## Done when

- `designOf` reads today's cover for a book without `design`; each of the 4 designs' boxes matches the kit's
  numbers within 0.5 % of the board.
- Spine: a title longer than the spine's length ends with `…` and fits; a short one is unchanged.
- coverTone: every row of the rd-cover-2 4.1 table; `contrast` symmetric; `luminance` of white 1, black 0.
- A saved book without `design` loads and saves byte-identical (R4).
- `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; existing cover / schema tests unedited and green.
