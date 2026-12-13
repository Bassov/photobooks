# switch-root

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item switch-root
Status: done

Item SW3 of the redesign program's stage `switch` (Designer Spec `switch` §3 SW3, amended by `switch-1` §6;
decisions D2, D3). The new kit builds and serves at `/uikit/`, the frozen old kit at `/uikit/archive/`,
`/uikit/next/` only forwards. Mechanical switch; no look changes.

## Scope

- [x] `uikit/scripts/build.mjs`: one build of the new kit's config into `<outDir>` with `emptyOutDir: true`; the
      old kit's build call goes. `uikit/vite.next.config.ts`: `outDir` `dist`, `emptyOutDir: true`.
      `uikit/package.json`: `dev` runs the new config on 5173, `dev:next` goes.
- [x] New `uikit/next/public/next/index.html`: the forwarder (`location.replace("../index.html" + search + hash)`,
      `<noscript>` link, title `Polka UI kit`, no stylesheet, no bundle).
- [x] e2e: every `goto` of the old kit (`/uikit/…` outside `/uikit/next/`) → `/uikit/archive/…`, including the
      old-kit specs kept by Owner Q-40 (SW2); then one scripted replace of every `/uikit/next/` in `e2e/**` →
      `/uikit/` (own commit); by hand `kit-next-tree`'s build test ("the kit builds at the root, the archive under
      it") and the bar test's last two lines open `/uikit/archive/…`.
- [x] Two new tests in `kit-next-tree.spec.ts`: `/uikit/next/#/feature/kit-sample?scenario=x` ends at
      `/uikit/index.html#/feature/kit-sample?scenario=x`; `/uikit/next/#/archive` ends at
      `/uikit/index.html#/archive` and shows `h1` `Archive`.
- [x] `scripts/assert-uikit-in-dist.mjs` and its test: root loads `assets/kit.js` + `fonts/OFL-SchibstedGrotesk.txt`
      exists; `archive/index.html` loads `assets/kit.js` and `archive/assets/kit.js` exists; `next/index.html`
      exists without `kit.js`.
- [x] `scripts/vite-uikit-middleware.mjs`: dev `/uikit/` mounts the new kit (`uikit/vite.next.config.ts`, root
      `uikit/next`).
- [x] Every other reference to `/uikit/next/`, `dev:next` and the old build call in `scripts/`, `.github/`,
      `package.json`, `playwright*.config.*`, `bin/` fixed, or listed in the PR body with a reason (docs wording is SW6).
- **Browser check:** `/uikit/` opens Polka, `/uikit/next/#/…` forwards, `/uikit/#/archive` doors open
  `/uikit/archive/index.html#/…` (e2e `kit-next-tree`, `kit-next-archive`).

## Done when

- `grep -rn "/uikit/next/" e2e scripts` = 0 except the forwarder tests.
- `dist/uikit/index.html` has title `Polka UI kit` and links `./fonts/fonts.css`; `dist/uikit/photos` absent,
  `dist/uikit/archive/photos` present; `pnpm build` passes `assert:uikit-in-dist`.
- The bar's Archive link and the cell's link read `#/archive`, boxes unchanged (74 × 32; 97 × 16.8; cell
  570 × 64.25 at 1440, 358 × 70.25 at 390, within 0.5 px); a door's resolved address is `/uikit/archive/index.html#/…`.
- The two new tree tests pass; `kit-next-tree`, `kit-next-archive`, `kit-next-index`, `kit-archive`,
  `kit-warm-chrome` pass.
- `pnpm format:check`, `pnpm lint`, `pnpm uikit:build` pass; `pnpm-lock.yaml` unchanged.

## Out of scope

- `uikit/src/**` deletion (SW4), source move (SW5), `docs/design.md` / README rewrite (SW6),
  `uikit/next/public/archive/**`, `designer/**`.
