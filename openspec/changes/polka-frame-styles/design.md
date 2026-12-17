## Decisions

1. `StylesHost` is a render-prop component around the kit's `FrameSection`: it reads the book store for `own` and
   draws `SaveStyleHost` beside the section. `FramePanel` keeps its props. Kit parts only, no new tokens.
2. `own` = the book's `frameStyles` that are not a preset id, named by `frameStyleName`.
3. List choice → `applyFrameStyle` (`none` → `undefined`); Mat / Line / Corners → `editFrameStyle`, clamped to
   `STYLE_RANGES`. Each commit passes a fresh `historyKey` to `dispatchBookOp`, else `editFrameStyle`'s coalesce key
   folds two commits into one step.
4. `SaveStyleHost`: the kit's dialog with `proposedName`, `inUse` = `nameInUse(name, own)`; Save → `newFrameStyle`
   with the trimmed name.

## Touch-set & Test Plan

| Path                                              | Why                           |
| ------------------------------------------------- | ----------------------------- |
| `src/polka/editor/design/panel/StylesHost.tsx`    | the style list's host         |
| `src/polka/editor/design/panel/SaveStyleHost.tsx` | the Save as a style dialog    |
| `src/polka/editor/design/panel/FramePanel.tsx`    | hosts the styles part         |
| `e2e/polka-design-styles.spec.ts`                 | I3, I4, I6 framestyle-arrange |

- Reuse: kit `FrameSection`, `SaveStyleDialog`, `STYLE_RANGES`, `proposedName`, `nameInUse`; core `frameStyleName`.
- Unit: `StylesHost`, `SaveStyleHost`, `FramePanel` tests (P25b's inert test becomes the real one).
