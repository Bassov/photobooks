## Decisions

1. `CoverBarView` takes all data by props, nothing from `demo/` (designs, colours, faces, the title's font, the photo's tone, the book's added fonts, words, the `FontReader`). The list's open state stays in the View (`defaultFontsOpen`) with an optional `onFontsOpenChange`, so the wrapper's `useFontReader` still routes a refusal to the foot or a toast.
2. `CoverBar.tsx` becomes the demo wrapper with today's props: it reads `BookFontsContext`, runs `useFontReader` and passes the sample's values.
3. `FontReader`, `FontReading`, `FontFoot` move to `cover/types.ts`; `lostFont` to `cover/designs.ts`; `demo/fonts.ts` re-exports them.
4. `off` drops the named group and the rule before it; `canAdd={false}` drops the `<hr>`, the add button and the file input; ↓ on the last font then stays put.
5. `FontButton` takes `wrong?: boolean` in place of reading the context.

## Touch-set & Test Plan

| Path                                            | Why             |
| ----------------------------------------------- | --------------- |
| `uikit/src/cover/CoverBar/CoverBarView.tsx`     | new View        |
| `uikit/src/cover/CoverBar/CoverBar.tsx`         | demo wrapper    |
| `uikit/src/cover/FontList/FontList.tsx`         | props           |
| `uikit/src/cover/FontButton/FontButton.tsx`     | props           |
| `uikit/src/cover/types.ts`                      | reader types    |
| `uikit/src/cover/designs.ts`                    | `lostFont`      |
| `uikit/src/cover/demo/fonts.ts`                 | re-exports only |
| `uikit/src/cover/CoverBar/CoverBarView.test.ts` | component tests |
| `docs/roadmap/P5/polka-kit-cover-bar.md`        | item            |

- Tests: View from plain props (no provider, no hook); `off` per group; `canAdd={false}`; wrapper markup equals View markup with the sample's values; FontButton `wrong`. e2e: the `kit-next-cover-bar` / `font-*` specs unedited.
