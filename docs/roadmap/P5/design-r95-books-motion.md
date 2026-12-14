# design-r95-books-motion

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item design-r95-books-motion
Status: done

Round 95 M283, M284 (phase P wave 1, fix in prod): prod `?ui=polka` Books jumps on `Remove book` and `Duplicate` where the kit moves, and after the last book is removed the focus is lost instead of landing on A02's yellow button. Source: Designer parity rd-prod-w1 p2 (spec §6 B04, kit rd-start 4.2). D8 override (Owner 2026-12-05): no interface size.

## Scope

- [x] M283: the kit's Books motion (`places`, `fadeOut` and the close-up of `uikit/src/start/demo/BooksDemo.tsx`) moves into `uikit/src/start/BookGrid/` (new module, values unchanged: fade `--t-state` 120 ms; close-up `--t-move` 240 ms `--ease-out`; Duplicate `--t-move` 240 ms `--ease-spring`; reduced motion at once); `BooksDemo.tsx` uses it from there; the product reaches it through `src/polka/kitStart.ts` and `src/polka/start/BooksScreen.tsx` uses it on Remove and Duplicate.
- [x] M284: `src/polka/screens/library.tsx`: when the last book is removed, the focus moves to A02's `Choose a photo folder…` button in the frame A02 appears.
- [x] `e2e/polka-start-books.spec.ts` pins M283 and M284.
- **Browser check:** `?ui=polka` Books at 1440 × 900 with the nine sample books: Remove a tile of the first row (it fades where it stood, the next closes up), Duplicate the second (the first springs past its new place and back); with reduced motion both at once; remove the last book: A02 with its yellow button focused.

## Musts

- M283 at 1440 × 900: during `Remove book` a fading copy of the removed tile stands at its old rect for ~120 ms and the following tile passes x values between its start and end (sampled with `requestAnimationFrame`); on `Duplicate` the next tile passes intermediate x values and overshoots its end, as the kit's (104 → 373.9 → 356.8); with `reducedMotion: 'reduce'` both are done in one frame.
- M284: after the last removal `document.activeElement` is `Choose a photo folder…` within one frame of A02 appearing; the first Tab from it goes where the kit's goes.
- Kit unchanged: kit-next start e2e pass unedited.

## Done when

- M283, M284 pinned in e2e and green; `pnpm typecheck`, `pnpm uikit:typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; `git grep -n "demo/" src/polka` finds no product import of the kit demo.

## Hard nos

- No edits to `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`, `src/render/**`, `src/polka/editor/**`, `uikit/src/book/**`, `uikit/src/cover/**`, `uikit/src/settings/**`, `uikit/src/shelf/**`, `src/shelf/**`, `src/polka/PolkaApp.tsx`, `src/polka/settings/**`, `src/editor/session/**`, `src/editor/projectSession.ts`, `src/core/**`.
