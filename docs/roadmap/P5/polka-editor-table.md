# polka-editor-table

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-editor-table
Status: done

## Scope

P09b of `rd-prod-w2` (spec §1, §2, §4, §6 P09b and Musts E2, E5–E8, E10, §13). Lane `frame`, after P09a (#1174)
and P09p (#1183). UI ref `uikit#/feature/editor-chrome-toolbar`. D8 override (Owner 2026-12-05): the new tree has
no interface size; Must E9 (150 %) does not apply. Lane files: `src/polka/editor/EditorScreen.*`,
`src/polka/editor/frame/**`, `src/polka/kitFrame.ts` (door lines only), `e2e/polka-editor-frame.spec.ts`,
`e2e/polka-editor-bar.spec.ts` (E4 only). Off limits: `uikit/**`, `scripts/check-polka-tree.mjs`,
`.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`, other `src/polka/kit*.ts`, `src/render/SpreadView.*`,
`src/polka/editor/paper/**`, `src/polka/screens/**`, `src/polka/start/**`, `src/polka/settings/**`, `PolkaApp.tsx`,
`src/editor/session/**`, `src/editor/projectSession.ts`, `src/shelf/**`, `src/core/**`, `src/polka/plan/**`.

- [ ] `editor/frame/TableArea.tsx`: the kit's `Table` in `EditorScreen.tsx`'s table slot; the camera's fit room
      from `src/editor/camera.ts`; pan by Space or `H` held + drag; no Pan button, no Zoom menu (D10.6); wheel as
      the kit's camera (Ctrl + wheel zooms at the pointer, today's numbers).
- [ ] `editor/frame/status.ts`: `editorStatus` → the kit's status line on the table (only the sentences today's
      pill shows); the word `filmstrip` reads `tray` (Designer decision).
- [ ] Toasts stand where the kit's do (above the tray, +26 on the whole book, +76 on a spread); a second replaces
      the first.
- [ ] Narrow forms: the kit's `TopBarView` measures itself (`useFrameNarrow` needs no host value), so no
      `narrow.ts`.
- [ ] `e2e/polka-editor-frame.spec.ts`: Musts E2 (Unsaved changes / Saving / Not saved through the autosave test
      seam), E5 (Window 1024, Window 880: kit narrow forms, no sideways scroll), E6 (More menu rows with §2's off
      rows), E7 (status line place and type; toast place, second replaces), E8 (Space + drag and `H` + drag pan;
      nothing named Pan or Zoom menu), E10 (Tab order per rd-frame 4.10), each against
      `/uikit/#/full/editor-chrome-toolbar?scenario=<name>&still=1`, rects and computed type within 0.5 px, the same
      words.
- [ ] Flaky E4 (`e2e/polka-editor-bar.spec.ts:300`, `tooltip dx: -88.5 vs -89.5` in CI): fix the cause in
      `src/polka/editor/frame/**` (never loosen the test); 10/10 with `--repeat-each=10`.
- **Browser check:** `?ui=polka` editor shows the kit's table, status line, toasts and narrow forms; Space / H +
  drag pans an open spread; the old editor (no `?ui=polka`) is unchanged.

## Done when

- `?ui=polka` editor shows the kit's table, status line and narrow forms; E2, E5–E8, E10 pass; E4 passes 10/10
  with `--repeat-each=10`; `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; the old
  editor (no `?ui=polka`) unchanged.
