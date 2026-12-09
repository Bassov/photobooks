## Decisions

1. Markup, CSS and pictures per Spec switch-1 3.2–3.4; `pk-arch-*` classes, existing tokens only (`docs/design.md`);
   doors via `href.frozen(to)`, relative, so SW3's move needs no source change.
2. `OutLink` gains optional `rel` (default `noreferrer`); doors pass `noopener`. No new permission or header.
3. The page scrolls to its top on mount.

## Touch-set & Test Plan

| Path                                                    | Why          |
| ------------------------------------------------------- | ------------ |
| `uikit/next/src/kit/ArchivePage.tsx`                    | page         |
| `uikit/next/src/kit/ArchivePage.css`                    | page         |
| `uikit/next/src/kit/router.ts`                          | route        |
| `uikit/next/src/kit/App.tsx`                            | route        |
| `uikit/next/src/kit/KitBar.tsx`                         | nav          |
| `uikit/next/src/kit/title.ts`                           | title        |
| `uikit/next/src/kit/CreditsPage.tsx`                    | credit       |
| `uikit/next/src/settings/OutLink/OutLink.tsx`           | rel          |
| `uikit/next/src/components-page/sections/500-menus.tsx` | href         |
| `uikit/next/public/shots/CREDITS.md`                    | credit       |
| `uikit/next/public/shots/archive/old-kit.jpg`           | picture      |
| `uikit/next/public/shots/archive/old-demo.jpg`          | picture      |
| `uikit/next/public/shots/archive/bookcase.jpg`          | picture      |
| `uikit/next/public/shots/archive/walkthrough.jpg`       | picture      |
| `e2e/kit-next-archive.spec.ts`                          | Spec 5       |
| `e2e/kit-next-index.spec.ts`                            | old href pin |
| `e2e/kit-next-overlays.spec.ts`                         | old href pin |
| `e2e/kit-next-pages.spec.ts`                            | old href pin |
| `e2e/kit-next-selects.spec.ts`                          | old href pin |
| `e2e/kit-next-tree.spec.ts`                             | title, bar   |
| `e2e/kit-next-foundation-r57.spec.ts`                   | note count   |
| `e2e/kit-next-start-shell.spec.ts`                      | note text    |

- Reuse: `OutLink`, `pk-col` / `pk-h1` / `pk-lead`, the kit focus ring.
- Tests: e2e only; happy boxes, interact by paint, new tab, Back; skill `ui-review` before push.
