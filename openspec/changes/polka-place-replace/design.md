## Decisions

1. `TrayHost` starts and ends a tray carry (4 px); `useCarry` follows `state/carry` and starts a frame's carry
   itself. Release and Esc are read in the window's capture phase: `TrayHost`'s bubble `pointerup` ends the
   carry, and `usePick`'s Esc goes back to the whole book (unit-tested).
2. Targets (`dropPlaces.ts`, pure, geometry over the engine's frames): photo frame; a page holding an empty frame
   (`PageDrop`); a spread with 6 photos refuses (kit `FULL`); a frame's photo onto another frame or the tray. The
   whole book's gap: the kit's rule over the cells' rects, `at` in 1…n−1 only. `PlanHost` exposes no hook, so the
   layer mounts from `slots/Plan.tsx` (cells do not step aside; named in the PR).
3. `placeOps.ts`: one `dispatchBookOp` per drop, fresh history key; at most 6 photos on a spread.
4. Words: the kit's demo strings copied, pinned in e2e to the kit's exports (demo modules are no door).
5. Paint is the kit's: `Carried` (300 / 240 ms), `PageDrop`, `InsertLine`, a `pk-slot[data-target]` overlay
   (`--yellow`); the source frame at the kit's `.pk-slot[data-source]` 0.32, tiles by `Tray`'s `sources`. No new
   token. Skill `ui-review` before push.

## Touch-set & Test Plan

| File                                     |
| ---------------------------------------- |
| `src/polka/editor/spread/useCarry.ts`    |
| `src/polka/editor/spread/dropPlaces.ts`  |
| `src/polka/editor/spread/placeOps.ts`    |
| `src/polka/editor/spread/CarryLayer.tsx` |
| `src/polka/editor/spread/SpreadHost.tsx` |
| `src/polka/editor/slots/Plan.tsx`        |
| `src/polka/kitBook.ts`                   |
| `scripts/check-polka-tree.mjs`           |
| `knip.json`                              |

- Tests: `src/polka/kitBook.test.ts`, `spread/{dropPlaces,placeOps,useCarry}.test.ts`,
  `e2e/polka-place-replace.spec.ts` (D1–D7 at 1440 × 900 and 1024 × 768, paint by `elementsFromPoint` / rects).
- Reuse: `editor/multiDrop.ts`, `savedTemplates`, `spread/arrange.ts`, `state/toasts`.
