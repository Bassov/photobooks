# switch-drop-old-source

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item switch-drop-old-source
Status: done

Item SW4 of the redesign program's stage `switch` (Designer Spec `switch` §3 SW4, decisions D2, D3).
The old kit's source tree goes; the frozen archive `uikit/next/public/archive/` stays the only copy of
its build. Mechanical; no look changes. Owner Q-40 keeps the old-kit e2e specs: the source files they
read move to a frozen fixture copy.

## Scope

- [ ] Delete `uikit/src/**`, `uikit/index.html`, `uikit/vite.config.ts`, `uikit/public/**`.
- [ ] `uikit/tsconfig.json` `include` `["next/src"]`, `paths` goes; `uikit/package.json` drops each
      Spec candidate dependency that `grep -rn` in `uikit/next/src uikit/scripts uikit/vite.next.config.ts`
      does not find; `pnpm-lock.yaml` follows (lockfile-only).
- [ ] `e2e/fixtures/kit-archive-src/`: the old tree's `.ts`, `.tsx`, `.css` and `kit/*.json` files, bytes
      unchanged, relative paths kept; the 9 old-kit specs (kit-guide, kit-personal-site-books,
      kit-tokens, kit-library, kit-sliders, kit-book-settings, kit-editor-canvas, kit-editor-chrome,
      kit-credits) and `uikit/scripts/shots.mjs` read it (kit-credits reads the archive's `photos/hi`).
- [ ] `e2e/import-folder-loaf.spec.ts`: photos from `uikit/next/public/archive/photos/hi`.
- [ ] `e2e/kit-next-tree.spec.ts`: the cross-import test goes; one test that `uikit/src` does not exist.
- [ ] `src/editor/UnsupportedBrowserScreen.test.tsx`: the old-kit copy test goes;
      `UnsupportedBrowserScreen.css` comment names no kit copy.
- **Browser check:** N/A (no product or kit change; the kit build's `assets/kit.js` keeps its sha256).

## Done when

- `uikit/src` and `uikit/public` do not exist; `pnpm uikit:typecheck` and `pnpm uikit:build` pass.
- `dist/uikit/assets/kit.js` has the same sha256 as before the change.
- `scripts/kit-archive.test.mjs` passes (57 files); `grep -rnE "from ['\"]\.\./uikit/src" e2e src scripts` = 0.
- The 9 old-kit specs keep every test and assertion and pass.
