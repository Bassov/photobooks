# polka-kit-tray

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-tray
Status: done

## Scope

`[prep]` K2 of `rd-prod-w2` (spec §2 R1, §3 count rule, "Doors", K2 row; lane `kit-frame`, after K1 #1150). No
pixel changes: the kit draws what it draws today; no kit e2e edited. Off limits: `scripts/check-polka-tree.mjs`,
`.dependency-cruiser.cjs`, `knip.json`, `src/polka/kitBook.ts`, `uikit/src/book/**`, `uikit/src/frame/TopBar/**`,
`src/polka/editor/**`, `src/polka/screens/**`, `src/polka/start/**`, `src/editor/**`, `src/core/**`,
`uikit/src/finish/**`.

- [x] `Tray/trayModel.ts`: `TrayPhoto.tone?: string`; no tone → the `PhotoTile`'s own waiting ground (`--table`).
- [x] `Tray/Tray.tsx` reads `photo.tone` (no `demo/sampleBook` import); `bounds?: () => DOMRect` by prop, default
      the window (`winBox`); `folder` stays a prop.
- [x] `Tray/trayFolder.ts`: `FOLDER` → argument (`trayFolders(folder)`, `nextTrayFolder(current, folders)`);
      `Tray/TrayFolder.tsx` passes its `folder`.
- [x] New `uikit/src/core/win.ts`, moved from `kit/win.ts` (no imports of its own); `kit/win.ts` re-exports it.
- [x] `frame/demo/sampleBook.ts`: the sample photos carry `tone`.
- **Browser check:** none (no pixel change; the kit's tray e2e specs pass unedited).

## Done when

- Unit tests: tone / no tone on the tiles, `bounds` drives the handle's default height, the folder argument.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; the kit's
  tray e2e specs pass unedited.

## Done

- 2026-12-14: `TrayPhoto.tone` (sample photos carry it), `Tray.bounds`, `trayFolders(folder)` /
  `nextTrayFolder(current, folders)`, `core/win.ts` (`kit/win.ts` re-exports). No door lines yet: `FRAME_MODULES`
  in `check-polka-tree.mjs` pins them (off limits here). `TrayFrameDemo.tsx` not moved: six importers live in
  `uikit/src/book/**` (K3's lane).
