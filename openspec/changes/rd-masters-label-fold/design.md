## Decisions

1. The fold is the Spec's 4.3 CSS alone: the notes group and the warning shrink, page numbers `flex: none`, the words in a 24 px wrapping box (`::before` holds line one) that wraps them out of sight. Plain flexbox gives the hand-off's table, so no script measures it. The words' box is the warning's one `span`; `.pk-fp-warn` stays 11 tall (C22's tooltip anchors on it).
2. The tooltip reuses `useNoteTip` with a `folded` predicate (asked as the pointer arrives: the words' `scrollHeight > clientHeight`), no focus opening; its trigger is the triangle, so it stands 5.5 px under the row.
3. Its words come from a new `WarnTipContext`, provided by `TagDemo` (`missingToast`'s first line); `Flatplan` is not edited.
4. MF09/MF10 live in `masters/scenarios/missing-files/`; `pages/rd-book.ts` `feature()` joins rd-masters' scenarios of the slug.
5. No new tokens: `--ink`, `--font-mono`, the kit `Tooltip` (plain), `Icon` `tri`. Empty state N/A (a label row); skill `ui-review` before push.

## Touch-set & Test Plan

| File                                                              | Why            |
| ----------------------------------------------------------------- | -------------- |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.tsx`               | tooltip        |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.css`               | fold           |
| `uikit/next/src/book/FlatplanCell/noteTip.ts`                     | predicate      |
| `uikit/next/src/book/FlatplanCell/warnTip.ts`                     | context        |
| `uikit/next/src/masters/demo/TagDemo.tsx`                         | `of`, `reveal` |
| `uikit/next/src/masters/demo/longBook.ts`                         | sample         |
| `uikit/next/src/masters/scenarios/missing-files/09-label-fold.ts` | MF09, MF10     |
| `uikit/next/src/masters/scenarios/master-tag/03-label-fold.ts`    | TG07           |
| `uikit/next/src/pages/rd-book.ts`                                 | listing        |
| `e2e/kit-next-masters-label-fold.spec.ts`                         | M7 checks      |

- Tests: e2e only (kit), paint by ink and hit stack; neighbours `kit-next-book-*`, `-cover-*`, `-masters-*`, `-pages`, `-index`.
