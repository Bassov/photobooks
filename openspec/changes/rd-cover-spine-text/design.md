## Decisions

1. `Cover.spine?: string`: absent = the spine follows the title (`spineText`); a kept edit (also `""`) sets it. Picks keep it.
2. `text.ts` types the spine as a third place (`TypedPlace`) in the same draft / keep / Esc / Undo state; its step stores the old `spine` (maybe absent), so Undo restores following.
3. `cover/SpineField/Spine.tsx`: a button filling the spine face with the text and one mark child (values: Designer specs rd-cover 3, rd-cover-2 3). Ring ink on any colour (rd-cover-2 4.10.2).
4. `SpineField.tsx` wraps `CaptionField` unchanged in a positioned box so its own `x − 8`, `+ 9` rule lands at the Spec's place; `onInput` on the box drafts letters; a capture `focusout` towards the bar's picks is stopped and the field refocused on `pointerup`, so it stays open (4.10.3). Tokens `--ink`, `--on-ink`, `--r-paper`; none new.

## Touch-set & Test Plan

| Path                                                                 | Why                                                              |
| -------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `uikit/next/src/cover/SpineField/Spine.tsx`                          | spine place                                                      |
| `uikit/next/src/cover/SpineField/SpineField.tsx`                     | field                                                            |
| `uikit/next/src/cover/SpineField/SpineField.css`                     | marks                                                            |
| `uikit/next/src/cover/CoverSet/CoverSet.tsx`                         | renders `Spine`                                                  |
| `uikit/next/src/cover/CoverSet/CoverSet.css`                         | spine text cut                                                   |
| `uikit/next/src/cover/demo/cover.ts`                                 | `spine`, `spineText`                                             |
| `uikit/next/src/cover/demo/text.ts`                                  | spine place                                                      |
| `uikit/next/src/cover/demo/CoverDemo.tsx`                            | wiring                                                           |
| `uikit/next/src/cover/scenarios/cover-editor/17-cover-spine-text.ts` | CV17, CV44, CV45                                                 |
| `e2e/kit-next-cover-spine-text.spec.ts`                              | checks                                                           |
| `uikit/next/src/cover/CoverText/CoverText.tsx`                       | exports `BAR_PICKS`                                              |
| `e2e/kit-next-cover-text.spec.ts`                                    | Shift+Tab to the back from the spine (a stop since C6, spec 4.8) |

- Reuse: `CaptionField`, `lightOn`, `useCoverText`.
- Tests: e2e only (kit), one clipped-screenshot paint check of the dark pair; `uikit:build` + `uikit:qa:quick`.
