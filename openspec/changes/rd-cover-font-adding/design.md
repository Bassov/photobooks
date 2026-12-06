## Decisions

1. `fonts.ts` `useFontReader`, held by `CoverBar` (mounted for the whole Cover screen), so a read outlives the list; `FontList` draws its state. Timers per Spec 4.9.1 (`setTimeout`, page clock).
2. One callback `onAddFont(font | null, name, setTitle)`: `CoverDemo` adds to `cover.fonts`, sets the title and records one `fontStep` through a new `useCoverText` `record`.
3. The scrollport is the fonts' wrapper inside a flex layer whose `max-height` is the Spec's room (4.9.2).
4. `FontList` gains a static `foot` slot (C14 `WarnBlock`): CV26's numbers include the four-line foot; C18/C19 make it live.
5. Security: the chosen file is read client-side only (`File.arrayBuffer` → `FontFace`), never uploaded; a face that fails to load is dropped.

Tokens as in C16 and the kit tree (`--ink`, `--ink-2`, `--fill`, `--hair`, `--font-code`).

## Touch-set & Test Plan

| File                                                                  | Why                                        |
| --------------------------------------------------------------------- | ------------------------------------------ |
| `uikit/next/src/cover/demo/fonts.ts`                                  | reader hook                                |
| `uikit/next/src/cover/FontList/FontList.tsx`                          | way in, busy row, status, scrollport, foot |
| `uikit/next/src/cover/FontList/FontList.css`                          | the same, styles                           |
| `uikit/next/src/cover/FontButton/FontButton.tsx`                      | long name's tooltip                        |
| `uikit/next/src/cover/FontButton/FontButton.css`                      | 168 wide, name cut                         |
| `uikit/next/src/cover/CoverBar/CoverBar.tsx`                          | holds the reader                           |
| `uikit/next/src/cover/demo/CoverDemo.tsx`                             | start fields, the answer                   |
| `uikit/next/src/cover/demo/text.ts`                                   | `record(step)`                             |
| `uikit/next/src/cover/scenarios/cover-editor/22-cover-font-adding.ts` | CV22, CV23, CV26                           |
| `e2e/kit-next-cover-font-adding.spec.ts`                              | the checks                                 |

Reuse: `Spinner`, `WarnBlock`, `addFace`, `fontNameOf`, `fontStep`. Tests: e2e only (file chooser, `page.clock`, `pixelsAt`).
