## Decisions

1. `library.tsx` owns the listing (mount, `recentsRevision`, `relist()`), keyed by `libraryId`; stale answers dropped. `null` → B13 places (last listing of the tab, else five 213 wide); empty or away → P04's `FirstRunScreen`; else `BooksScreen`. `not-found` → A04 via `libraryMissing`; other failures → `start-error` toast, grid kept.
2. `LibraryScreen` owns one `ToastQueue` via a `StartToasts` context (`startState.ts`) that `StartFrame` prefers, so `Switch back` (10 s, `library-changed`) survives the books → A02 switch.
3. `BooksScreen` composes the kit's Start parts as the kit's `BooksDemo` does (focus after Remove / Cancel / Change). The demo's column CSS is demo-only (door forbids `demo/`), so `.po-books*` repeats it with kit tokens (`--ink`).
4. `booksView.ts` (pure): summary → `TileBook` (page mm, 1 : 1 unknown), kit `bookLine`, `created` = listing order, kit `sortBooks` / `matchBooks`.
5. `TileCover` = `face`: derived-cache URL in kit `Picture` over `coverBackFill`; title by `bookObjectLayout`, `COVER_TITLE_FACES`, sans = `Inter Variable` (book font, D9), ink `--on-ink` on a photo.
6. Security: no new surface; every command is an existing session call; covers use the existing derived-cache object URLs.

## Touch-set & Test Plan

| path                                            | why     |
| ----------------------------------------------- | ------- |
| `src/polka/screens/library.tsx`                 | routing |
| `src/polka/start/BooksScreen.tsx`               | screen  |
| `src/polka/start/BooksScreen.css`               | column  |
| `src/polka/start/booksView.ts`                  | model   |
| `src/polka/start/TileCover.tsx`                 | cover   |
| `src/polka/start/TileCover.css`                 | cover   |
| `src/polka/start/StartFrame.tsx`                | toasts  |
| `src/polka/start/startState.ts`                 | context |
| `src/polka/screens/library.test.tsx`            | unit    |
| `src/polka/start/BooksScreen.test.tsx`          | unit    |
| `src/polka/start/booksView.test.ts`             | unit    |
| `src/polka/start/TileCover.test.tsx`            | unit    |
| `src/polka/start/sessionDouble.test-helpers.ts` | unit    |
| `e2e/polka-start-books.spec.ts`                 | e2e     |

Tests: unit per file; e2e L1–L13 (empty, happy, interact, scroll) against the kit; skill `ui-review` before push.
