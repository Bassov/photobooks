## Decisions

1. `Flatplan` gains `mode` (default `arrange`) and `tag?: (index, pages) => ReactNode`. Design: 12 px above, row gap 16, each spread's tag as the last thing of `FlatplanCell`'s `.pk-fp-end`, which then stands at rest with the tag alone (`data-tag`); `Shuffle` and "…" keep their hover rule. The tag's place is positioned so the paper's shadow does not paint over it. Without a tag, Arrange's DOM and CSS are as today. Book does not import `masters/`.
2. The whole book in Design has no inspector (table 1440 × 804). `frame/**` is out of the lane: `Flatplan.css` hides `.pk-frame-insp` while a Design flatplan is on the table (`:has`); named in the PR body.
3. `masters/demo/masters.ts`: `MASTERS`, `MASTER_OF` (B on 1–2, None on 15–16, A elsewhere); `masters/demo/state.ts`: `tagsOf`. `masters/scenarios.ts` globs as rd-book's and renders `BookDemo`; `BookStart.tags` reaches `Flatplan`.
4. `MasterTagButton`: plain `button`, out of the Tab order until M6, named `Master of pages 7–8: A Default`.

## Touch-set & Test Plan

| File                                                         | Why                   |
| ------------------------------------------------------------ | --------------------- |
| `uikit/next/src/masters/MasterTagButton/MasterTagButton.tsx` | tag                   |
| `uikit/next/src/masters/MasterTagButton/MasterTagButton.css` | rest look             |
| `uikit/next/src/masters/demo/masters.ts`                     | masters               |
| `uikit/next/src/masters/demo/state.ts`                       | tags                  |
| `uikit/next/src/masters/scenarios.ts`                        | glob                  |
| `uikit/next/src/masters/scenarios/master-tag/01-tags.ts`     | TG01                  |
| `uikit/next/src/pages/rd-masters.ts`                         | screen                |
| `uikit/next/src/book/Flatplan/Flatplan.tsx`                  | mode, tag             |
| `uikit/next/src/book/Flatplan/Flatplan.css`                  | gaps, inspector       |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.tsx`          | right end             |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.css`          | right end             |
| `uikit/next/src/book/demo/BookDemo.tsx`                      | pass-through          |
| `e2e/kit-next-masters-tags.spec.ts`                          | TG01                  |
| `e2e/kit-next-index.spec.ts`                                 | counts 1 → 4, 33 → 36 |
| `e2e/kit-next-pages.spec.ts`                                 | pager n 33 → 36       |

Existing kit tokens only (`--surface`, `--ink-2`, `--hair`, `--font-mono`); skill `ui-review` applies. e2e: geometry, colours, paint, Arrange.
