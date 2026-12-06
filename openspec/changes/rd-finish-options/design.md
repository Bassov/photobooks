## Decisions

1. `PdfOptions` is controlled (`value` = open, booklet, bleed; `onChange`), built from ui `Disclosure`, `Segmented` and `Switch` as they are. No radio, no tick box (D10.1). The ui `Switch` keeps react-aria's hidden `input role="switch"`; the e2e checks no `role=checkbox` and no `input[type=radio]`.
2. `demo/options.ts` ports `summary()` and `makes()` from Studio `_finish.js`; `checkFor()` drops `cover: true` rows when a booklet is picked.
3. The setting lives in `FinishStart.options` (`demo/state.ts`), so closing and reopening the sheet keeps it; `AT_REST` stays closed, `None`, bleed on (N1/N2 pins unchanged).
4. Sizes per roadmap / `measure.json` (`13b`, `45`); tokens only (`--ink-2`, `--hair`, `--font-ui`; `docs/design.md`), CSS by context over the ui parts as `FinishCards.css` does.

## Touch-set & Test Plan

| File                                                             | Why                        |
| ---------------------------------------------------------------- | -------------------------- |
| `uikit/next/src/finish/PdfOptions/PdfOptions.tsx`                | new component              |
| `uikit/next/src/finish/PdfOptions/PdfOptions.css`                | its sizes                  |
| `uikit/next/src/finish/demo/options.ts`                          | words, rules               |
| `uikit/next/src/finish/demo/state.ts`                            | `options` in the state     |
| `uikit/next/src/finish/demo/FinishCards.tsx`                     | PdfOptions in the PDF card |
| `uikit/next/src/finish/demo/FinishCards.css`                     | old slot CSS moves         |
| `uikit/next/src/finish/demo/FinishDemo.tsx`                      | keeps the setting          |
| `uikit/next/src/finish/demo/words.ts`                            | drop `OPTIONS`             |
| `uikit/next/src/finish/scenarios/pdf-export/06-options-open.tsx` | PE06                       |
| `uikit/next/src/finish/scenarios/pdf-export/07-no-bleed.tsx`     | PE07                       |
| `uikit/next/src/finish/scenarios/pdf-export/08-booklet-2.tsx`    | PE08                       |
| `uikit/next/src/finish/scenarios/pdf-export/09-booklet-4.tsx`    | PE09                       |
| `e2e/kit-next-finish-options.spec.ts`                            | N3 checks                  |

- Tests: e2e only (kit, no `src/`): PE06–PE09 boxes and words, four summaries, interaction, cover rows gone by paint, no radio / checkbox, kept after reopen.
