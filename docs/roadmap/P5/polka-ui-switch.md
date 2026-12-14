# polka-ui-switch

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-ui-switch
Status: done

## Scope

Source: Designer Spec `rd-prod-w0` §4, §5 row P03, §6, §7 (Owner Q-44, 2026-12-13). `?ui=polka` loads the new tree (`src/polka/`) beside the old one; without the switch the product is exactly as today. P02 `polka-kit-source` (#1115) opened the doors.

- [ ] Switch: `src/uiTree.ts` `chooseUiTree(search, storage)` → `'old' | 'polka'`: the first `ui` in the address (`polka` / `old`, exact) wins and is written to `localStorage['photobooks.ui.tree.v1']`; else a stored `polka`; else old. Other values ignored; storage that throws → the address alone decides, no error. `<html data-ui>` set before the mount; chosen once per load; the address is not rewritten.
- [ ] Root: `src/main.tsx` keeps `./lib/zodJitless` first, chooses, then `await import('./oldTree')` (holds `../styles/app.css`, calls `mountPhotobooks` unchanged) or `holdUiScaleAtOne()` + `await import('./polka/mountPolka')` (`./kit.css` first, then what `mountPhotobooks` does minus `applyUiScale`). A tree chunk that fails to load goes the `staleChunkReload` way.
- [ ] `src/polka/PolkaApp.tsx` reads the session as `App.tsx` does and shows `src/polka/screens/{unsupported,welcome,library,editor}.tsx` in `<main class="po-root" data-surface>`; the start sequence of `App.tsx` moves unchanged to `src/editor/session/startProductSession.ts`, called by both.
- [ ] One size (D8): `holdUiScaleAtOne()` in `src/ui/uiScale.ts`: `uiScale()` 1, `effectiveDpr()` = `devicePixelRatio`, `appInnerHeight()` = `innerHeight`, `useUiScale()` `{ choice: 1, effective: 1 }`; nothing written to `<html>`; `photobooks.ui.scale.v1` neither read nor written. Called from `main.tsx` for the new tree only.
- [ ] Stand-in: `src/polka/NotRebuilt.tsx` + `.css` (kit `EmptyState` + one `Link`): "This screen is not rebuilt yet" / "The new interface does not have it so far. The present one does." / "Open the present interface" → same address with `ui=old`; centred on `--paper`, 401 × 77.45 at ≥449 px, wraps at 390; no focus on load.
- [ ] Tests pinning the entry: `src/main.test.ts` covers both trees; `src/App.test.tsx` mocks follow the move. `docs/design.md`: one paragraph on how to see the new interface.
- **Done when:** `e2e/polka-ui-switch.spec.ts` S1–S10 of Spec §4.5 green; unit tests `uiTree`, `uiScale` (hold), `PolkaApp` (four surfaces), `mountPolka`, `startProductSession` green; `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, `pnpm test` green; `pnpm test:lhci` within the present budgets (else report in the PR, `budget.json` not raised).
- **Hard nos:** no `--ui-scale`, `zoom`, `uiScale` import in `src/polka/` (D8); no `--font-book`, `.pk-book`, Newsreader there (D9); the new tree imports no `.tsx` of `src/editor/`; `src/ui/mountPhotobooks.tsx`, `index.html`, `public/**`, `uikit/**` unchanged; no product e2e spec edited.
- **Browser check:** `/?ui=polka` shows the stand-in centred in Schibsted Grotesk on `--paper`; its link opens the present interface; `/` afterwards stays on the present one.
- **UI kit:** `uikit/src/ui/EmptyState`, `uikit/src/ui/Link` (unchanged).
