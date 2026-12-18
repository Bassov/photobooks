# design-r108-tile-tip

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r108-tile-tip
Status: done

## Scope

- [x] **M320:** Design, photos shown (tray open): a placed tile under the pointer shows the kit tooltip `On pages 7–8` (`On page 8` on a one-page spread, wide digit dash), as kit scenario "A placed photo under the pointer" does; unplaced tiles keep the file name. Prod `TrayHost` passes the kit Tray's `tipOf` in Design only (Arrange keeps what the kit shows there), pages derived from the book.
- [x] Every place that renders the prod Tray keeps working; the PR body lists them.
- [x] Unit test for the tip text; e2e (Design tray spec): hover a placed tile in Design → tooltip text and box equal to the kit's; an unplaced tile → file name.
- **Done when:** the boxes above; typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green.
- **Browser check:** Design with photos shown: hover a placed tile → `On pages …` tooltip; hover an unplaced one → file name.
- **Hard nos:** no edits to `tray/useRemove.ts(+test)`, `tray/useTrayRun.ts`, `making/**`, `frame/**`, `sample/**`, `EditorScreen.tsx`, `design/photo/**`, `spread/CropHost.tsx`, `design/grid/**`, `masters/**`, `src/editor/LayoutCycle*`, `layouts/**`, `uikit/**`.
- **Source:** Designer parity rd-prod-w3 p3 (Round 108).

## Done

`tray/tileTip.ts` turns the first spread holding the photo (`pagesOf`, cover and endpapers not counted) into the kit's `On pages 2–3` / `On page 1`; `TrayHost` passes it as the kit Tray's `tipOf` only when the mode is Design on a spread (EditorScreen's `design`), so Arrange, the whole book and the cover keep the file name. e2e `polka-design-photos.spec.ts` M320 measures the kit scenario's tooltip and prod's: same wide dash, height, gap above the tile and centre (±0.5 px), width ±1 px, painted on top; an unplaced tile shows its file name. Stryker 13/13 killed on touched files.
