# polka-finish-show

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-finish-show
Status: done

## Scope

P39b of `rd-prod-w6` (spec §5 P39b: the `Show` table and Musts W1–W4). Lane `finish-ui`, after P39a
`polka-finish-sheet` (#1222). D8 override: no interface size. D9: missing Cyrillic of the kit faces is not raised.
Lane files: `src/polka/finish/shows.ts`, `src/polka/finish/reveal.ts` (+ unit tests), `src/polka/finish/FinishHost.tsx`,
`e2e/polka-finish-show.spec.ts`. Off limits: `src/polka/editor/**` (its `view` / selection APIs are called, not
edited), `src/polka/cover/**`, `src/polka/settings/**`, `src/polka/kit*.ts` doors, `scripts/check-polka-tree.mjs`,
`uikit/**`, `src/core/**`, `src/editor/**`, `src/shelf/**`, `src/site/**`.

- [ ] `finish/shows.ts`: where a check row's `Show` goes. One page → close the sheet, `view.open(spreadId)`, the
      first frame the row is about picked. Several pages → close the sheet, `view.back()`, then `reveal`. `missing`,
      `cover`, `settings`, `font`, `settings:hosting`: one line each; `null` where the place does not exist on main.
- [ ] `finish/reveal.ts`: finds the kit's cell of the first page by role and accessible name and scrolls it to the
      middle; no test id added to any kit file.
- [ ] `finish/FinishHost.tsx`: passes `onShow` to the kit's check rows; a row whose place is `null` gets no `Show`.
- [ ] `e2e/polka-finish-show.spec.ts`: W1 one-page row: the sheet closes, the spread is open, the frame picked,
      focus in the table (paint check); W2 a three-page row: the whole book, the first cell inside the viewport by
      `getBoundingClientRect`; W3 a row whose place is `null` has no `Show`, its facts at the right edge as the kit;
      W4 `Show` is named `Show: <sentence>`.
- **Browser check:** `?ui=polka` editor with a book whose check has a one-page row and a several-pages row: `Show`
  on the first opens that spread with the frame picked; on the second the whole book with the first page's cell
  in the middle.

## Done when

- W1–W4 pass; unit tests for `shows.ts` and `reveal.ts`; `pnpm typecheck`, `pnpm deps`, `pnpm knip`,
  `pnpm check:polka-tree` green.
- The PR body lists each row of the `Show` table and each Must with how it is met, and which `shows.ts` places are
  `null` and why.
