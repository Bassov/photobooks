# polka-book-making

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-book-making
Status: done

## Scope

P17b of `rd-prod-w2` (spec §11 P17, §4 `slots/Making.tsx`, §13 lane `making`): the product's book making on the
kit's `Making`. UI ref `book-making`. After K6, P10 `polka-tray` (#1241), P11b `polka-whole-book` (#1234), P17a
(`src/editor/session/makingStore.ts`, `bookFromFolder.ts`), P18 `polka-missing-files` (#1249).

- [x] `making/makingModel.ts`: `makingStore` → the kit's `Making` props (the folder's photos as read, the sort's
      cells in the store's date order, the flight plan from the filled book) and the tray's `placing`; the show's
      own phases `read → sort → fly → book` paced by the real reading (a photo lands when it is read, the count is
      the real count) and the kit's eases (`Making/timing.ts`); the closing toast (`runToast`, the second line with
      `Show` when files were not added).
- [x] `making/MakingHost.tsx`: the kit's `Making` over the table while a making runs; `Skip` (a key or a press, as
      the kit's) ends the show on the whole book while the reading goes on; `prefers-reduced-motion` the kit's still
      form (the sheet cross-fades). `slots/Making.tsx` replaces the stand-in.
- [x] `tray/TrayHost.tsx`: the smallest edit, the tray's `placing` (and `Show` opening the left-out list).
- **Browser check:** `e2e/polka-book-making.spec.ts` at 1440 × 900: K1 12 JPEGs with dates out of name order → the
  book's photos in date order; K2 the three phases in order with the kit's parts (rects at a held frame through the
  making's test seam, paint checked); K3 `Skip` in phase 1 → the whole book at once (paint checked), the tray counts
  up, the book filled when the reading ends; K4 `prefers-reduced-motion` → scenario "04"; K5 the leftover tail stays
  unplaced and the toast says the kit's sentence.

Lane boundaries: only the files above. Off limits: `spread/**`, `slots/Spread.tsx`, `layouts/**`, `design/**`,
`slots/Design.tsx`, `EditorScreen.tsx`, `state/mode.ts`, `frame/**` (#1250 holds `Bar.tsx`), `slots/Cover.tsx`,
`cover/**`, `finish/**`, `settings/**`, `src/shelf/**`, `src/site/**`, `uikit/**`, `src/polka/sample/**` (wave 1),
`scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`; `state/**`,
`src/editor/**`, `src/core/**` called only. Redesign overrides D8, D9.

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, unit tests green.
- `e2e/polka-book-making.spec.ts` covers K1–K5 and passes.
- PR body lists each Must and how it is met, and the `TrayHost` edit.
