## Implementation

- [x] 1. `trayOf` / `coverOn`, the one source of the placed count (`book/demo/trayOf.ts`, `trayOf.test.ts`).
- [x] 2. `BookDemo` and `CoverDemo` (Cover, Endpaper) trays from `trayOf` (M272; `Pages taken away` via `BookDemo`).
- [x] 3. `Empty frames` on pages 7–8 after Remove on page 8 (M270).
- [x] 4. `Custom, 10 frames` with 05 and 06; `Custom, a layout taken` takes `One per page` (M271).
- [x] 5. `e2e/kit-next-r89-book-counts.spec.ts`; moved pins in the arrange-photo, carry and custom specs.

## Manual test scenarios

1. `/uikit/#/full/drag-place-replace?scenario=Empty%20frames`: 7–8 / 110, one empty frame, `87 of 91 placed`.
2. `/uikit/#/full/layouts-shuffle?scenario=Custom%20arrangement`: ten frames, 05 and 06, `88 of 91 placed`.
3. `/uikit/#/full/cover-editor?scenario=Photo%20selected`: Remove → `87 of 91 placed`, 91 unplaced; Undo → 88.
4. `/uikit/#/full/book-settings?scenario=Pages%20taken%20away`: `87 of 91 placed`, no low-res; Undo → 88, `1 low-res`.

OK 1–4 (and `#/demo` Cover Remove): walked by `e2e/kit-next-r89-book-counts.spec.ts`, 7/7 passed locally; agent
manual-qa drives the prod editor only, so this kit-only change cites the spec.
