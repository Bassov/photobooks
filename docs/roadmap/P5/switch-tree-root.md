# switch-tree-root

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item switch-tree-root
Status: done

Item SW5 of the redesign program's stage `switch` (Designer Spec `switch` §3 SW5, decisions D2, D3).
The new kit's source moves from `uikit/next/` to `uikit/`. Renames and path strings only; no look or
behaviour change. Spec file names keep `kit-next-`; comments in product code citing old kit source stay.

## Scope

- [ ] `git mv uikit/next/src uikit/src`, `uikit/next/public uikit/public`, `uikit/next/index.html uikit/index.html`,
      `uikit/vite.next.config.ts uikit/vite.config.ts` (its `root` line goes).
- [ ] Paths: `uikit/scripts/*.mjs`, `uikit/package.json` (`dev`), `uikit/tsconfig.json` (`include` `["src"]`),
      `uikit/.gitignore` (`!public/shots/`), `uikit/README.md`, root `vite.config.ts` (`uikit/src/**/*.test.ts`),
      `scripts/vite-uikit-middleware.*`, `scripts/kit-next-brand.test.mjs`, `scripts/kit-archive.*`,
      `scripts/sample-book-pdf.mjs`, `public/photos/hi/PHOTO-CREDITS.md`; e2e `../uikit/next/src/` → `../uikit/src/`,
      `uikit/next/public/` → `uikit/public/`.
- [ ] `e2e/kit-next-tree.spec.ts`: fonts read from `uikit/public/fonts`; the SW4 test that `uikit/src` does not exist
      becomes one that `uikit/next` does not exist.
- **Browser check:** N/A (no product or kit change; the kit build's file list and `assets/kit.js` bytes are unchanged).

## Done when

- `uikit/next` does not exist; `grep -rn "uikit/next" . --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=docs --exclude-dir=dist`
  finds only the forwarder address `/uikit/next/`, its built place `dist/uikit/next`, and `.gitleaksignore`'s
  historical fingerprints (each listed with its reason in the PR body).
- The file list of `dist/uikit` is the same as before and `assets/kit.js` has the same byte length.
- `/uikit/next/#/demo` still forwards; `scripts/kit-archive.test.mjs` passes (57 files); the unit tests in
  `uikit/src/**/*.test.ts` run, same count as before; `pnpm uikit:typecheck` and `pnpm uikit:build` pass.
