## Decisions

1. **M290 — the screen's own line.** The table's status reads the global editor status; the cover carry sets none. The Cover and Endpaper screens render `CarryStatus` in the table's content, as the kit's `CoverDemo`: a `display: contents` span with `--pk-status-top: 12px` around the kit's `StatusLine` with `pk-table-status` (no new tokens).
2. **When it stands** (`useCarryLine`): as the kit's `useCarry`, from the lift (`state/carry` starts holding photos) until the carry ends; then `is-out` for 240 ms (at once with reduced motion), a new `key` per carry. Every carry path goes through `state/carry` (tray press-drag; no keyboard carry on these screens).
3. **Words**: `OVER_FRONT`, `TYPE_ONLY`, `OVER_ENDPAPER` copied from `uikit/src/cover/demo/CoverDemo.tsx` (the polka tree forbids `demo/` in a closure); a unit test reads the demo via `import.meta.glob` and holds them equal. _Type only_ follows `useCoverDrop`'s predicate (`design === 'type'`).
4. **M291**: `Toasts` passed the raw view to `toastBottom`, which lifts toasts over the bar only on `spread`; the Cover and Endpaper screens have a bar under the table too. `Toasts.tsx` maps `cover` / `endpaper` to the spread's place; `place.ts` stays (PR #1337's lane).

## Touch-set & Test Plan

| File                                                      | Why                                          |
| --------------------------------------------------------- | -------------------------------------------- |
| `src/polka/cover/carryStatus.ts`                          | new: words, `useCarryLine`                   |
| `src/polka/cover/CarryStatus.tsx`                         | new: the kit's `StatusLine` at the table top |
| `src/polka/cover/CoverScreen.tsx`                         | renders `CarryStatus`                        |
| `src/polka/cover/EndpaperScreen.tsx`                      | renders `CarryStatus`                        |
| `src/polka/editor/frame/Toasts.tsx`                       | cover / endpaper toasts above the bar        |
| `src/polka/cover/carryStatus.test.tsx`                    | unit                                         |
| `src/polka/cover/CoverScreen.test.tsx`                    | unit                                         |
| `src/polka/cover/EndpaperScreen.test.tsx`                 | unit                                         |
| `src/polka/editor/frame/Toasts.test.tsx`                  | unit                                         |
| `e2e/polka-cover-status.spec.ts`                          | e2e M290, M291                               |
| `docs/roadmap/P5/design-r97-cover-status.md`              | item                                         |
| `docs/roadmap.md`                                         | index line (item add)                        |
| `openspec/changes/design-r97-cover-status/proposal.md`    | plan                                         |
| `openspec/changes/design-r97-cover-status/design.md`      | plan                                         |
| `openspec/changes/design-r97-cover-status/tasks.md`       | plan                                         |
| `openspec/changes/design-r97-cover-status/.openspec.yaml` | plan                                         |

- Tests: unit — words = kit's per screen, fade / reduced motion, toast bottom; e2e — M290 rect/type/paint, gone after drop/Esc/release; M291 toast rect + bar hit probe.
