## Decisions

1. Thumb covers → no tier: `usePaper` maps a frame's drawn long edge × dpr ≤ 320 to no request (`tierPastThumb`), and asks `ensureThumb` for each photo (cells never asked before; their only picture was the 1280 tier). General rule, not a `thumb` flag: a small frame in the spread editor needs no 1280 either.
2. Book-held thumbs: `thumbCache` reads the open book's placed ids once per book snapshot (`placementCountByAsset`); eviction spares them in a first pass, the URL sweep never frees them; a book change relists every URL for the next sweep. The 128 MB budget stays: 720 thumbs × ≤60 KB ≤ 43 MB.
3. Tier cache in bytes: `ByteLru` (in `objectUrlLru.ts`, beside the count LRU) with `keep` = a listener holds the key, and the newest spared. Budget 2 × 3840 × 1950 device px × 2 B/px ≈ 30 MB; `lastTier` uses the same bound.
4. No overscan: warm-ahead (`warmRange`, a window each side) only calls `ensureThumb`.

## Touch-set & Test Plan

| File                                   | Why                                        |
| -------------------------------------- | ------------------------------------------ |
| `src/polka/editor/paper/usePaper.ts`   | no tier under the thumb; ensure thumbs     |
| `src/editor/thumbCache.ts`             | book-held bytes and URLs                   |
| `src/photo/tierCache.ts`               | byte budget, held tiers stay               |
| `src/photo/objectUrlLru.ts`            | `ByteLru`; `BoundedLru` no longer exported |
| `src/polka/plan/PlanHost.tsx`          | warm-ahead hook                            |
| `src/polka/plan/planWindow.ts`         | `warmRange`                                |
| `e2e/polka-book-pictures-stay.spec.ts` | Done-when e2e                              |

- Reuse: `placementCountByAsset`, `spreadFrames`, `ensureThumb`.
- Tests: unit (`usePaper`, `thumbCache`, `tierCache`, `objectUrlLru`, `planWindow`, `PlanHost`, `Paper`); e2e 300 / 5,000 photos.
