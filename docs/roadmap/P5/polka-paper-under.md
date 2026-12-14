# polka-paper-under

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-paper-under
Status: done

P24p of the Designer Spec `rd-prod-w3` §5: `SpreadView`'s `under` prop, which P24a (`polka-design-grid`) fills with the
kit's `GridUnder` beneath the photos. Lane `design-core`, after P09p (`polka-paper`, #1183). Kind `[prep]`, no proposal:
lite (two source files, no spec delta).

## Scope

- [x] `src/render/SpreadView.tsx`: prop `under?: ReactNode`, drawn over the page colour and under every frame, per page box; none by default (the old tree and its tests unedited).
- [x] `src/polka/editor/paper/Paper.tsx`: passes `under` through.
- [x] Musts (unit tests beside the files, `e2e/polka-paper-under.spec.ts` through the paper's test page): U1 a node given as `under` lies above the page ground and below a full-bleed photo (hit test `elementsFromPoint` and paint order by pixels); U2 with none, the old tree's pixels are equal.
- **Lane:** only `src/render/SpreadView.*`, `src/polka/editor/paper/**`, the e2e file. Not `src/polka/kit*.ts`, `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`, `uikit/**`, `src/polka/settings/**`, `PolkaApp.tsx`, `src/polka/start/**`, `src/polka/screens/**`, `src/editor/session/**`, `src/shelf/**`, `src/core/**`. Redesign overrides D8, D9.
- **Done when:** `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; old SpreadView tests unedited and green; U1, U2 pass; the PR body lists each line and Must and how it is met.
- **Browser check:** `?ui=polka` with the paper test page (`VITE_TEST_FIXTURES=1`), views `under` / `plain`: the probe shows on the bare page, never over a photo; the full-bleed last page is the same with or without it.

## Done

- `under` is a `.spread-view-under` layer (absolute, inset 0, z 0, no pointer) first in the page box, only when given; the paper test page gained views `under` / `plain` and a full-bleed photo (`bleed`) on the last page. Unit + e2e U1, U2 pass.
