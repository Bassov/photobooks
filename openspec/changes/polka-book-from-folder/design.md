## Decisions

1. `useMakeBook(toasts)`: one making at a time. `choose()` → `pickFolderWithDirectoryPicker()` (read; closed → nothing); `dropped()` → the first item's `getAsFileSystemHandle()`, asked inside the drop event; both → `makeBookFromFolder` (its scan is the worker-backed asset source). `noPhotos` stands until `back()`; a failure code → `sayFailure` (§2, key `start-error`); a throw → `Could not make the book.`.
2. Each screen passes its toast queue to `useFolderDrop`; `StartFrame` takes an optional `drop`. `library`: A02 (FirstRun) / always (Books); welcome, A03, A04 refuse with `LIBRARY_FIRST`. A02's `FirstRun` gets `lifted={drop.over}`.
3. `NoPhotos.tsx`: the kit's `NoPhotosScreen`, focus on its yellow button on mount (kit `moved` rule).
4. `New book…` → `choose`; off only while reading.
5. Kit primitives only, no new tokens (`docs/design.md`); skill `ui-review` before push.

## Touch-set & Test Plan

| File                                 | Why                                |
| ------------------------------------ | ---------------------------------- |
| `src/polka/start/useMakeBook.ts`     | the making from a dialog or a drop |
| `src/polka/start/NoPhotos.tsx`       | the kit's no-photos screen, focus  |
| `src/polka/start/FirstRunScreen.tsx` | A02 button, drop, lift, no-photos  |
| `src/polka/start/BooksScreen.tsx`    | `New book…`, drop, no-photos       |
| `src/polka/start/StartFrame.tsx`     | takes the screen's `drop`          |
| `e2e/polka-book-from-folder.spec.ts` | M1–M7                              |

- Tests: `useMakeBook.test.ts` (cancel, made, no-photos, code, throw, drop, one at a time); e2e M1–M7 with OPFS folders behind the dialog double, kit parity rects, drop-frame paint probe; "off" lines in the two Start unit tests and e2e specs.
