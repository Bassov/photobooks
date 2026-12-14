# polka-kit-source

Tag: prep
Milestone: P5
Title: Bug: Polka: the product reads the kit in place (two doors in src/polka/, kit types pass the product's flags, polka tree checks)
Status: done

## Scope

Source: Designer Spec `rd-prod-w0` §3, §5 row P02, §6 (Owner Q-44, 2026-12-13). Nothing imports the doors yet (P03 does), so the app bundle and the present interface do not change.

- [x] Kit types: the 42 `exactOptionalPropertyTypes` errors in the 23 files of `uikit/src/ui/` (`Checkbox`, `Dialog`, `IconButton`, `ListBox`, `Menu`, `NumberField`, `PhotoTile`, `Picture`, `Popover`, `ProgressRow`, `SearchField`, `Segmented`, `Select`, `Tabs`, `TextArea`, `TextField`, `Toast`, `ToastRegion` + `toastQueue.ts`, `ToolGroup`, `Toolbar`, `Tooltip`, `ViewToggle`) fixed types only (`| undefined` on an optional prop, or the attribute passed only when set); no rendered element, attribute, class or CSS line changes. `uikit/src/ui/README.md` last bullet: the product imports this folder through `src/polka/kit.ts` and it must pass `pnpm typecheck` as well as the kit's check.
- [x] Doors: `src/polka/kit.ts` (one `export * from '../../uikit/src/ui/<Name>/<Name>'` per folder of `uikit/src/ui/`, folder order, nothing else), `src/polka/kit.css` (fonts, tokens, type, base `@import`s in the kit's order), `src/polka/README.md` (≤10 lines).
- [x] `scripts/check-polka-tree.mjs` + test, `pnpm check:polka-tree`, wired in `quality/gates.json` beside both `check:css-tokens` entries: T1 door, T2 no Tailwind, T3 one size, T4 tokens, T5 book face (allow list empty); the test feeds each rule one failing and one passing sample.
- [x] `.dependency-cruiser.cjs`: `src-no-uikit` replaced by `kit-through-the-door`, `door-takes-components`, `kit-ui-stays-closed`, `polka-no-old-ui`, `polka-no-old-screens`, `old-no-polka`.
- [x] Guards: `knip.json` entry `src/polka/kit.ts!`; `scripts/assert-no-uikit-in-app-bundle.mjs` + test assert no kit pages (marker `Polka UI kit`); the CI step renamed "Assert app bundle has no kit pages"; `vite.config.ts` `resolve.dedupe: ['react', 'react-dom', 'react-aria-components']`; `docs/design.md` section "How the product reads the kit".
- **Done when:** `pnpm typecheck`, `pnpm uikit:typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, `pnpm test` green (kit errors under the product's flags 42 → 0); the `e2e/kit-*.spec.ts` specs of the changed components pass unedited with no new baseline; the `check:polka-tree` test shows T1–T5 each failing on its bad sample; the app bundle has no kit code.
- **Hard nos:** no interface size in `src/polka/` (D8); no `--font-book`, `.pk-book`, `Newsreader` there (D9); `index.html`, `public/**`, `src/fonts/**`, `src/main.tsx`, `src/App.tsx` unchanged; no kit tree outside `uikit/src/ui/` edited.
- **Browser check:** none (prep: nothing reads the doors until `polka-ui-switch`).
- **UI kit:** `uikit/src/ui/` (all 43 components, imported in place, unchanged in look).

## Done note

The 42 errors sat in 23 files; 21 kit files changed (20 of the list plus `Field/Field.tsx`). The shared `FieldWords` (`Field/Field.tsx`) and `TooltipBodyProps` took `| undefined`, which cleared IconButton, TextArea and ViewToggle with no edit there.
