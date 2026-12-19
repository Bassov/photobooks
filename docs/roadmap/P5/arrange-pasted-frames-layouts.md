# arrange-pasted-frames-layouts

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item arrange-pasted-frames-layouts
Status: done

## Scope

- [ ] Polka Arrange: a spread whose photo frames were pasted in Design to four or six (Designer parity notes rd-prod-w3 p5–p15) shows the layouts row, never a blank one. When none of the sheet's ten layouts has as many frames as the spread has photos, the row offers the layouts with the most frames (Hero + grid's five: four photos all keep a frame, six or more send the rest to the tray), led by the spread's `Custom, n frames` tile. Picking a layout arranges the pasted frames; book Undo takes it back. Fix in `src/polka/editor/layouts/useLayoutsBar.tsx` (`rowLayouts`), unit tests, one e2e check in `e2e/polka-custom.spec.ts` (paste to four and six, row painted).
- **Browser check:** `?ui=polka&testLibrary`, pages 18–19 with two photos: Design, pick both frames, Ctrl C, Ctrl V → Arrange row reads `Custom, 4 frames` + `Hero + grid`; Ctrl V once more → `Custom, 6 frames` + `Hero + grid`.
