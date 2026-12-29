## Decisions

1. The kit's `Cover` gets an optional `titleFont: 'serif' | 'serif-italic' | 'sans'`; `coverOf` passes only these three values, so older sites draw as before.
2. `coverRoot` writes `data-title-font` on the front face's root only. `engine.css` adds the rules after the design rules, at a higher specificity: serif faces → `--ps-face-title-serif` at 400, upright or italic; sans → `--ps-face-title-sans`, upright, at the design's weight (the Cover screen's `titleFace`). The two new engine tokens are "Lora Variable" and "Inter Variable" (the app's files), else the kit's "Lora" and "Inter". They are not `--ps-face-serif` / `--ps-face-sans`: Preview does not load `site.css`, so those are the kit's Newsreader and Schibsted there. Spine and label rules are untouched.
3. Sizing stays the engine's (`emWidth` / `setTitle`); e2e pins a 60-character title inside the front.

## Touch-set & Test Plan

| File                                      | Why                                                                                                                                          |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/shelf/model/kitShape.ts`             | `Cover.titleFont`                                                                                                                            |
| `src/shelf/model/coverOf.ts`              | hand the known `titleFont` over                                                                                                              |
| `src/shelf/model/shelfData.test.ts`       | unit: three values passed; missing / unknown left out                                                                                        |
| `uikit/src/shelf/site/engine.ts`          | `Cover.titleFont`; `data-title-font` on the front                                                                                            |
| `uikit/src/shelf/site/engine.css`         | the three title faces                                                                                                                        |
| `e2e/polka-site-cover-title-font.spec.ts` | Preview and published home: happy (4 × 3 computed face, fonts paint differently), long (60 characters inside), empty (no value: design face) |

- Reuse: `coverQuarters` `makeBook`, `polkaPublish` fake R2 + static server, `siteExport` `polkaPublishToDone`.
- Tests: unit + e2e above (e2e written first, fails on main); no PBT (closed list).
