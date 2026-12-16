## Implementation

- [x] 1. Trace T9 and name the cause: the `:not(…:has())` rule in `FlatplanCell.css` restyles ~1600 elements per
      mounted row (bisected by deleting rules in the page; PR body).
- [x] 2. `ui/Menu/menuHost.ts`: `MenuHostContext` + `useMenuHost(open)`; `FlatplanCell` counts open menus into
      `data-menu` (`menuHost.test.ts`).
- [x] 3. `SpreadMenu` and `TagMenu` report their `open` (`menuHost.test.ts` scenario opens).
- [x] 4. `FlatplanCell.css`: the three rules read `[data-menu]`; no `:has(` left (`menuHost.test.ts`).
- [x] 5. e2e T6: pointer away with the tag menu open, the cell keeps `data-menu` and its 4 px lift
      (`e2e/polka-master-tags.spec.ts`).

## Manual test scenarios

1. Design mode, 120 pages: scroll the whole book top to bottom; no stall, tags drawn.
2. Open a spread's tag menu, move the pointer away: the cell stays lifted with its right end shown; Esc closes it and
   the focus is back on the tag.
