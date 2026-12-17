## Decisions

1. `slots/Guides.tsx` mounts `guides/GuidesLayer.tsx`: a box over the spread under the camera with a kit `GuideLine`
   per guide (Guides on), and the kit `Rulers` portalled into the table found by `closest('.pk-table')` from the
   layer, so they stand over the table. `DesignHost` is not edited. Tokens: the kit's, none new.
2. Movable: the spread's own and its parent copies (`viewGuides`) unless `locked`; the parent's and `book.guides`
   are drawn locked (Spec §2 until P33).
3. `guides/useGuides.ts` reads presses with the kit `pressedGuide`. Ruler: `addGuide` at once, then `moveGuide`
   with one coalesce key (R5), step `Add guide`; a placed guide `Move guide` past 3 px. Let go by
   `guideDropOutcome`: cancel → `discardStep`; remove → `discardStep` then `removeGuide` (`Delete guide`). Esc,
   cancel, blur → `discardStep`. Locked: no op, `Guide locked`.
4. The held guide's sentence is today's guide pill; `Guide locked` joins `frame/status.ts`'s lock lines.

## Touch-set & Test Plan

| File                                                  | Why           |
| ----------------------------------------------------- | ------------- |
| `src/polka/editor/design/slots/Guides.tsx`            | slot          |
| `src/polka/editor/design/slots/Guides.test.tsx`       | unit          |
| `src/polka/editor/design/guides/GuidesLayer.tsx`      | lines, rulers |
| `src/polka/editor/design/guides/GuidesLayer.test.tsx` | unit          |
| `src/polka/editor/design/guides/guides.css`           | layer box     |
| `src/polka/editor/design/guides/guideList.ts`         | book → kit    |
| `src/polka/editor/design/guides/guideList.test.ts`    | unit          |
| `src/polka/editor/design/guides/useGuides.ts`         | gesture       |
| `src/polka/editor/design/guides/useGuides.test.ts`    | unit          |
| `src/polka/editor/frame/status.ts`                    | lock line     |
| `src/polka/editor/frame/status.test.ts`               | unit          |
| `e2e/polka-design-guides.spec.ts`                     | G3–G5, G8     |

- Reuse: kit `GuideLine`, `Rulers`, `pressedGuide`; `guidesMath`, `viewGuides`, `discardStep`.
- Tests: unit per file; e2e against kit rects (0.5 px) with paint probes.
