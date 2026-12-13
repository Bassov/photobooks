## Decisions

1. The photo follows the selected frame (`inspector.ts` `photoFile` → `PHOTOS`, `ppiOf(file, frameMm(frame).w)`), so the fix is the scenarios' selection, not a hard-coded file: `selected: ["s1"]` (06's own frame on page 8, 362.6, 18.9, 114.8 × 172.2 mm). No literal `06.webp` or pixels in code; `ppiOf` gives 637.
2. Consequences of 1: `A missing file` marks `selected[0]` (`InspectorDemo.tsx` `framesAtStart`), so 06 is missing; the style scenarios key their look `styles.frames.s1`.
3. Mechanics tests in `kit-next-design-inspector-frame.spec.ts` that measure the hero (typing X, Lock and arrows) click the hero first; pins of the scenario's own state move to 06.

## Touch-set & Test Plan

| File                                                             | Why                                                       |
| ---------------------------------------------------------------- | --------------------------------------------------------- |
| `uikit/next/src/design/scenarios/inspector/01-frame.ts`          | `Frame` selects `s1`                                      |
| `uikit/next/src/design/scenarios/inspector/03-photo-states.ts`   | `A missing file` on `s1`                                  |
| `uikit/next/src/design/scenarios/inspector/07-frame-style.ts`    | list open on `s1`                                         |
| `uikit/next/src/design/scenarios/inspector/09-save-style.ts`     | Save as a style on `s1`                                   |
| `uikit/next/src/design/scenarios/inspector/10-locked-several.ts` | `Locked` on `s1`                                          |
| `e2e/kit-next-r89-inspector-photo.spec.ts`                       | new: five scenarios, `637 ppi`, thumb `currentSrc` 06     |
| `e2e/kit-next-design-inspector-frame.spec.ts`                    | moved pins                                                |
| `e2e/kit-next-demo-fix-photo-section.spec.ts`                    | comment: the missing file is 06                           |
| `e2e/kit-next-design-inspector-several.spec.ts`                  | `Page 8, locked`                                          |
| `e2e/kit-next-design-photo-states.spec.ts`                       | missing box on `s1`, `637 ppi`                            |
| `e2e/kit-next-design-styles.spec.ts`                             | IN07 on `s1`; Grid/Guides off before the line paint probe |

- Reuse: existing scenario/selection model; no new tokens or primitives.
- Tests: e2e only (scenario data; no logic changes, no unit surface).
