# rd-start-drop

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-start-drop
Status: done

## Scope

Redesign program stage `rd-start`, item S7 (Owner 2026-12-05): a folder carried over Start in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-start` (4.4; screen `01f-start-drop`), the Designer spec `rd-start` (2 tree, 3 `DropFrame` / `EmptyBook lifted`, 4.2 "A folder over the window", 5 A05 B12, 6 S7, 7 S7). Owner decisions D8 (no interface size), D9, D10 (D10.5, D10.11). Not here: reading the dropped folder (rd-frame / rd-book), the questions and their toasts (S6), the heading's narrow rule under 1200 (S8).

- [x] `DropFrame` (`over`): `absolute` in Start's root, inset 10, radius 14, 2 px dashed `--yellow`, wash `rgba(255,212,0,.07)`, opacity in `--t-state` (120 ms), `pointer-events: none`, `aria-hidden`; label `Drop to make a book` at the bottom centre, 22 px up (161 × 34.89 at 1440 × 900)
- [x] `useFolderDrop` on Start's root: shown only for a drag that carries `Files`; leaves on `dragleave` of the root, on drop and on Esc; a folder (`webkitGetAsEntry()?.isDirectory`, else a file with an empty `type`) calls `onMakeBook`; anything else is refused with a plain toast `Drop a folder of photos. Single photos are not taken.`; before a library is chosen `Choose the library folder first: the book needs somewhere to be kept.`
- [x] On the first run `EmptyBook` is `lifted` while the frame is shown; with books the screen under the frame does not change
- [x] Scenarios as files: A05 `Drop a folder` (A02 with the frame shown, the book lifted), B12 `Drop a folder` (B01 with the frame shown); `&still=1` keeps the frame for the checks
- [x] `e2e/kit-next-start-drop.spec.ts`
- **Browser check:** `/uikit/next/#/full/open-save-project?scenario=Drop%20a%20folder` and `/uikit/next/#/full/recents-home?scenario=Drop%20a%20folder` at 1440 × 900: the frame, its label and the lifted book; a drag of files (DragEvent with a DataTransfer) shows and hides it
- **Done when:** `e2e/kit-next-start-drop.spec.ts` green (the frame's box, dash, wash and label 161 × 34.89, 22 px up; 120 ms; `pointer-events: none`; shown only for files; leaves on dragleave / drop / Esc; with books the screen under it does not change; the first run's `EmptyBook` lifted; `new File([], "Trip")` makes a book, a JPEG is refused with the toast; sizes ≤ 0.5 px, colours exact; the frame checked by paint once); existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `uikit/scripts/qa.mjs` untouched

## Done

Before a library is chosen there is no frame (the Studio demo's rule: the label would promise a book), and a drop is refused with its sentence. The books page uses a stand-in drop in `StartScreen` (`useStandInDrop`) until `BooksDemo` passes `drop` and `toasts` itself. Start's toasts stand in its root through `ToastRegion isStatic` (no F6 landmark yet).
