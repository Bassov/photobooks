## Decisions

1. `:has()` under `:not` restyles ~1600 elements per mounted row, also anchored on `.pk-fp-end`: the selector must go,
   not move.
2. Menu open = `FlatplanCell` state: `ui/Menu/menuHost.ts` holds `MenuHostContext` (a counter's open → close) and
   `useMenuHost(open)` (a layout effect: the mark lands before paint). `SpreadMenu` and `TagMenu` call it; outside a
   host it does nothing. The cell renders `data-menu`; the three rules read `[data-menu]`. In `ui/`, so the Masters
   door (`check-polka-tree`) reaches it without a new allowed module.
3. No CSS-only restore: the right end's children are `inline-flex` and `inline-grid`, so a "show again" rule cannot
   restore `display`.
4. No new tokens or primitives; visuals unchanged (lift 4 px, right end shown).

## Touch-set & Test Plan

| File                                           | Why                                   |
| ---------------------------------------------- | ------------------------------------- |
| `uikit/src/ui/Menu/menuHost.ts`                | new: `MenuHostContext`, `useMenuHost` |
| `uikit/src/book/FlatplanCell/menuHost.test.ts` | new: unit tests                       |
| `uikit/src/book/FlatplanCell/FlatplanCell.tsx` | counts open menus into `data-menu`    |
| `uikit/src/book/FlatplanCell/FlatplanCell.css` | three rules read `[data-menu]`        |
| `uikit/src/book/SpreadMenu/SpreadMenu.tsx`     | reports its `open`                    |
| `uikit/src/masters/TagMenu/TagMenu.tsx`        | reports its `open`                    |
| `e2e/polka-master-tags.spec.ts`                | T6 open-menu check                    |
| `docs/roadmap/P5/flaky-master-tags-t9.md`      | the item                              |

- Reuse: the cell's context modules (`coverOpen.ts`); LayoutThumb.test.ts's stylesheet read.
- Tests: unit `menuHost.test.ts`; e2e T6 (menu open, pointer away) and T9 (scroll, tags drawn).
