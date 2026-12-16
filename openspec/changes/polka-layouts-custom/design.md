## Decisions

1. `useCustom.ts`: `customOf` = core `isCustom` + the photo frames as the kit `Layout` (`id 'custom'`, kit `customName`), fractions of the spread or page via `thumbOf`; null without photo frames.
2. `saveAsTemplate`: `findSameSavedTemplate` hit → nothing added, not tied, `{ same }`; else `addSavedTemplate('Template N', slots, pages)` (N over that shape) and, when custom, one undo step `applyCustomLayout` with the same slots (frames stay; the tie is `templateId`).
3. Bar: custom → `[Custom, …suits.slice(0, 2)]`, pressed, a press on it ignored; Shuffle from Custom takes the first that suits.
4. `takeLayout` from custom → `say` rd-book-1's `layout-gone` words with `Undo` (`undoBook`), tray words as `more`.
5. Sheet: `custom`, `pressed: null` while custom; Save → tab `My templates`, name open; `same` → 1200 ms `Element.animate` lift −2 px of that tile (reduced motion: none).
6. Kit primitives only: `LayoutPicker`/`LayoutThumb` (pressed `0 0 0 2px var(--ink)`), `LayoutsSheet` own line, `ToastRegion`; no new tokens; skill `ui-review` before push.

## Touch-set & Test Plan

| Path                                              | Why                                                |
| ------------------------------------------------- | -------------------------------------------------- |
| `src/polka/editor/layouts/useCustom.ts`           | new: own arrangement, save                         |
| `src/polka/editor/layouts/useCustom.test.ts`      | new: unit                                          |
| `src/polka/editor/layouts/useLayoutsBar.tsx`      | Custom tile, toast                                 |
| `src/polka/editor/layouts/useLayoutsBar.test.tsx` | unit                                               |
| `src/polka/editor/layouts/useSheet.ts`            | own line, Save                                     |
| `src/polka/editor/layouts/useSheet.test.tsx`      | unit                                               |
| `e2e/polka-custom.spec.ts`                        | new: Z1–Z4                                         |
| `e2e/polka-layouts-bar.spec.ts`                   | setTrim scales spread 1 off its layout: laid again |
| `docs/roadmap/P5/polka-layouts-custom.md`         | item filled from the brief                         |

Unit per decision; e2e Z1–Z4 at 1440 × 900 and 1024 × 768 with rects / `elementsFromPoint`.
