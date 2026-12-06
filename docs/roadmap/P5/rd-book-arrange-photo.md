# rd-book-arrange-photo

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-arrange-photo
Status: done

## Scope

Redesign program stage `rd-book`, item B8 (Owner 2026-12-05): a photo selected in its frame in Arrange in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-book` (4.4, `03`, `03d`) and the Designer spec `rd-book` (§3 row PhotoInFrame, §6 B8, §7 B8). Owner decisions D8 (no interface size), D9 and D10. Uses rd-frame's `PhotoBar`, `placePhotoBar`, `Table` status line, `TopBar` history and `SpreadBar` read-only (no `frame/**` edits).

- [ ] `book/PhotoInFrame/` (`.tsx`, `.css`): the 2 px ink ring around the frame, rd-frame's `PhotoBar` placed by `placePhotoBar` (centred, lower edge 10 px inside the photo's, clear of the bar under the spread); Zoom 100–400 % and a drag move the photo under its frame, kept so no paper shows (`clampCrop`); open hand, closed hand while it moves; the status line `The photo moves inside its frame. The frame stays where it is` while it moves; Rotate (quarter turns), Remove (the frame empties), Esc (Caption or Replace off first, then let go)
- [ ] `book/demo/useArrange.ts`: selection and crops of the spread on the table; each gesture (a drag, one zoom however many values, Rotate, Remove) one step of rd-frame's Undo, named `… on pages 7–8`; the top bar's Undo, Redo, Ctrl Z and Ctrl Shift Z take the spread back and on
- [ ] `SpreadPaper` draws a frame's crop (zoom, move, turn) and numbers its frames (`data-slot`); `SpreadOnTable` takes the crops and the selected photo's ring and bar over the paper; `BookDemo` puts the spread in rd-frame's `Table` (camera off) for the status line
- [ ] Scenarios DP01 `Empty frames` (pages 13–14), DP02 `Photos placed`, CR01 `Photo selected`, CR02 `Photo moved` (Zoom 160 %, moved 9 % / 11 %, `03d`) as files under `book/scenarios/`; `drag-place-replace` and `crop-in-frame` become built
- [ ] `e2e/kit-next-book-arrange-photo.spec.ts`
- **Browser check:** `/uikit/next/#/full/crop-in-frame?scenario=Photo%20selected` at 1440 × 900: the hero photo of pages 7–8 ringed in ink with its bar; Zoom to 160 %, drag the photo: it moves inside the frame only, the status line names it, Undo takes it back; Esc lets it go
- **Done when:** `e2e/kit-next-book-arrange-photo.spec.ts` green on `#/full/drag-place-replace` (DP01, DP02) and `#/full/crop-in-frame` (CR01, CR02) at 1440 × 900: ring 2 px ink on the frame's box; bar 366 × 36, lower edge 10 px inside the photo's, centred; Zoom 160 % then a drag moves the photo, nothing of it painted outside the frame and no paper inside it; cursors grab / grabbing; one Undo step per gesture; Rotate, Remove, Esc; the status sentence; the ring checked by paint; sizes ≤ 0.5 px, colours exact; existing `e2e/kit-next-*.spec.ts` green (`kit-next-book-paper`'s built pin follows the two newly built features); `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `frame/**` untouched
