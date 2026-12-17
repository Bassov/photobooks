## Decisions

1. `cover/sequence.ts` is pure: `sequenceOf(spreadIds, endpapers)` → `Stop[]` (Cover, front endpaper while on, spreads, back endpaper while on); `stepFrom`, `endsOf` (Previous off only on the first, Next only on the last; a screen not in the walk goes nowhere, both off).
2. `cover/walk.ts` binds it to the editor: `walk(step)` reads `state/view`, the book store's spread ids and `settings.endpapers.enabled`, then calls `open` / `openCover` / `openEndpaper`; `useEnds(stop)` subscribes the same; `useScreenKeys(picked)` (Cover, Endpaper: ← → walk, Esc → `back()`); `useEndKeys(spreadId, …)` (spread: ← on the first, → on the last, capture phase before Arrange's `usePick`, which stops at the ends). Keys give way to answered keys, modifiers, fields, carry, Replace, a pick.
3. `SpreadHost`'s one edit: its bar's arrows call `walk`, `isFirst`/`isLast` from `useEnds`, plus `useEndKeys`. `usePick.turnPager` stays (DesignBar uses it).
4. CoverScreen's Next → `walk(1)` (the kit's `CoverBarView` keeps Previous off); EndpaperScreen's pager → `walk(±1)` with `useEnds`.
5. UI: no new tokens or primitives; the kit's `Pager` states only.

## Touch-set & Test Plan

- Files: `src/polka/cover/sequence.ts`, `src/polka/cover/walk.ts`, `src/polka/cover/CoverScreen.tsx`, `src/polka/cover/EndpaperScreen.tsx`, `src/polka/editor/spread/SpreadHost.tsx`; tests `src/polka/cover/sequence.test.ts`, `src/polka/cover/walk.test.ts`, `src/polka/cover/CoverScreen.test.tsx`, `src/polka/cover/EndpaperScreen.test.tsx`, `src/polka/editor/spread/SpreadHost.test.tsx`, `e2e/polka-cover-pager.spec.ts`, `e2e/polka-spread-arrange.spec.ts` (A2 pinned "off at the ends"; the arrows now cross them); `docs/roadmap/P5/polka-cover-pager.md`.
- Reuse: `state/view` setters, `bookStore` snapshots, `state/carry`, `state/replace`, the kit's `Pager`.
- Tests: unit (sequence order/steps/ends, the screens' arrows and keys, SpreadHost at the ends), PBT (walk shape; Next∘Previous = id; ends only at the ends), e2e Q1 (keys and arrows, ends off), Q2 (endpapers off), Q3 (Esc from Cover, both endpapers, a spread).
