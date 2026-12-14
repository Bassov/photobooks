# polka-sample-book

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-sample-book
Status: done

## Scope

Designer Spec `rd-prod-w1` §9 P08b (UI ref `uikit#/feature/recents-home` A01, A02, the sample line). The gate
(P08a, `openSampleBook`) and the folder's making (P07b) are on main.

- [ ] Start's A01 and A02 carry the kit's sample line: `Try the sample trip` + `91 photos, nothing is saved` (the
      count is the kit's `PHOTOS.length` through `src/polka/kitSample.ts`).
- [ ] Pressed: `openSampleBook()` opens the editor surface with a book that has no library: `Thailand, summer 2026`,
      280 × 210 mm, the 91 photos in the tray in the kit's order (pages are the engine's, not the kit's hand-laid ones).
- [ ] Leaving that editor for the books returns to Start as it was (A01 or A02); the sample is not listed; nothing
      is written to the library or to IndexedDB; reload → Start.
- [ ] Host down / offline: toast `The sample trip did not load. Check the connection and try again.` (key
      `start-error`), Start stays.

Files: `src/polka/start/FirstRunScreen.tsx`, new `src/polka/start/useSample.ts` + unit test, new
`e2e/polka-sample-book.spec.ts`; `e2e/polka-start-first-run.spec.ts` stops taking the kit's line out before parity.

## Done when

- e2e `polka-sample-book`: the line's words on A01 and A02 (painted, top at its centre); open → title, size, 91 tray
  photos in order; back → the same Start screen, books count unchanged, no IndexedDB / library-folder write;
  offline (route abort) → the toast, Start stays.
- `polka-start-first-run` parity holds with the kit's sample line measured (S1).
- Unit test for `useSample.ts`. ≤6 source files (tests count).

- **Browser check:** `?ui=polka` A01 and A02 show the line; pressing it lands on the editor surface; the host
  aborted shows the toast.
