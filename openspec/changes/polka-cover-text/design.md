## Decisions

1. `useCoverText(cover)` holds the draft in React state (the kit demo's begin / draft / keep / restore) and returns
   the cover drawn with it. Leaving a place dispatches one trimmed `setCoverText` with a fresh history key
   `cover-text:<uuid>`: one step per session, even for two sessions on one place (the op's own key would merge
   them). Unchanged text dispatches nothing; Esc drops the draft. The word `Edit cover text` is in `stepWords.ts`.
2. Places: `title` → `front`, `back`, `spine`. Light box and ring: the kit demo's `lightText` with core `lightOn`.
3. `CoverScreen` builds the kit `CoverText` slot; `SpineHost.tsx` builds the kit `SpinePlace`.
4. `CoverFaceHost` takes `face?: 'front' | 'back'`, ready for the deferred PlanHost line.
5. Visuals are the kit parts' own: no new tokens or primitives; skill `ui-review` before push.

## Touch-set & Test Plan

| File                                     | Why           |
| ---------------------------------------- | ------------- |
| `src/polka/cover/useCoverText.ts`        | text state    |
| `src/polka/cover/useCoverText.test.ts`   | unit          |
| `src/polka/cover/SpineHost.tsx`          | spine place   |
| `src/polka/cover/CoverScreen.tsx`        | wiring        |
| `src/polka/cover/CoverScreen.test.tsx`   | unit          |
| `src/polka/cover/CoverFaceHost.tsx`      | `face` prop   |
| `src/polka/cover/CoverFaceHost.test.tsx` | unit          |
| `e2e/polka-cover-text.spec.ts`           | X1–X3 (paint) |
| `e2e/polka-cover.spec.ts`                | V7 font probe |
| `docs/roadmap/P5/polka-cover-text.md`    | item filled   |
| `docs/roadmap.md`                        | index line    |
