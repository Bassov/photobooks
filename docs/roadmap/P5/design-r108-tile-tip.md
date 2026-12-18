# design-r108-tile-tip

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r108-tile-tip
Status: done

## Scope

- [ ] **M320:** Design, photos shown (tray open): a placed tile under the pointer shows the kit tooltip `On pages 7–8` (`On page 8` on a one-page spread, wide digit dash), as kit scenario "A placed photo under the pointer" does; unplaced tiles keep the file name. Prod `TrayHost` passes the kit Tray's `tipOf` in Design only (Arrange keeps what the kit shows there), pages derived from the book.
- [ ] Every place that renders the prod Tray keeps working; the PR body lists them.
- [ ] Unit test for the tip text; e2e (Design tray spec): hover a placed tile in Design → tooltip text and box equal to the kit's; an unplaced tile → file name.
- **Done when:** the boxes above; typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green.
- **Browser check:** Design with photos shown: hover a placed tile → `On pages …` tooltip; hover an unplaced one → file name.
- **Hard nos:** no edits to `tray/useRemove.ts(+test)`, `tray/useTrayRun.ts`, `making/**`, `frame/**`, `sample/**`, `EditorScreen.tsx`, `design/photo/**`, `spread/CropHost.tsx`, `design/grid/**`, `masters/**`, `src/editor/LayoutCycle*`, `layouts/**`, `uikit/**`.
- **Source:** Designer parity rd-prod-w3 p3 (Round 108).
