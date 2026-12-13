# review-f9-relink-memory

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item review-f9-relink-memory
Status: done

## Scope

Outside code review, finding #9 (unverified; verify first). Relinking a moved folder read every picked photo fully into memory (`file.arrayBuffer()` in `rescan.ts` and again in `relink/apply.ts`) only to seed size/mtime into the memory asset source, which then kept a second copy (`bytes.slice(0)` in `src/assets/memory.ts`). The session asset upgrade (`upgradeSessionAssets.ts`) and the memory-root import seed (`seedLibraryImport.ts` / `importPhotos.ts`, worker `returnSource` body) fed the same store the same way.

- [ ] The memory asset source keeps the picked `File` / `Blob`: size from `File.size`, bytes read only in `readForHash`, never retained
- [ ] Relink rescan + resolve of 200 picked files calls `arrayBuffer()` 0 times (unit test fails on main, passes after)
- [ ] `upgradeSessionAssetsForLibrary` reads no body to seed identity (unit test fails on main, passes after)
- [ ] Every caller that seeds the memory store (rescan, relink apply, session upgrade, library import seed) is fixed or listed in the PR body with a reason
- **Browser check:** none (no UI change); e2e `missing-assets-relink` and the changed e2e lane keep relinked photos painting
- **Done when:** the unit tests above pass; existing relink unit/e2e tests stay green; the PR body says whether the finding holds and whether a cheap rule would stop the class
- **Hard nos:** no edits to `src/editor/photoRootSession.ts`, `src/editor/projectSession.ts`, `src/App.tsx`, `src/assets/fsa/handles*.ts`, `src/project/**`, `stryker.config.mjs`, `quality/gates.json`, `uikit/**`; no UI or interface-size changes
