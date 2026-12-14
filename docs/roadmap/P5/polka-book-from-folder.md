# polka-book-from-folder

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-book-from-folder
Status: done

## Scope

Start makes a book from a photo folder in the new tree (P07b of design `rd-prod-w1` §8; UI ref `uikit#/feature/recents-home` A02 step 2, A05, B01 `New book…`, B12; `uikit#/feature/book-making` "No photos", "No photos: empty folder").

- [x] `Choose a photo folder…` (A02) and `New book…` (B01) open Chrome's folder dialog (read) → `makeBookFromFolder` (`src/polka/start/useMakeBook.ts`); no Create book dialog in the new tree. While the folder is read the yellow button is off; a closed dialog changes nothing.
- [x] A folder over the window: the kit's `useFolderDrop` (library open and not asking), handle from `getAsFileSystemHandle()`; refusals are the kit's two sentences; A05's book lifts.
- [x] `no-photos` → the kit's `NoPhotosScreen` in `StartFrame` (`src/polka/start/NoPhotos.tsx`); `Choose a folder…` asks again, `Back to your books` returns to §2's screen. Made → editor surface. Other failures → §2's toast.
- **Done when:** `e2e/polka-book-from-folder.spec.ts` covers Musts M1–M7 (1440 × 900); `polka-start-books` / `polka-start-first-run` specs pass with only the "button off" lines changed; `pnpm check:fast` green; stryker-diff meets the gate.
- **Browser check:** `/?ui=polka`, choose the library folder, then `Choose a photo folder…` with a folder of JPEGs opens the editor stand-in with a book named after the folder.
- **Hard nos:** no edits to `uikit/**`, `src/core/**`, `src/editor/projectSession.ts`, `src/editor/session/**` (bookFromFolder.ts used as is), `knip.json`; no `Switch back` wiring, no sample line (P08b).

## Done

`e2e/polka-book-from-folder.spec.ts` M1–M7 green locally (kit parity rects + drop-frame paint). `StartFrame.tsx` takes the screen's `drop` (one file past §8's list). Stryker sandbox gives "No tests were found" for `src/polka` (kit `react-aria` only in `uikit/node_modules`); `--inPlace` 88.5 %, deferred to a C-session. After the last book is removed, the focus is not yet sent to A02's yellow button (`src/polka/screens/library.tsx`, follow-up).
