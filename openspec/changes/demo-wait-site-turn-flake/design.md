## Decisions

1. Cause of the slow held turn: `reader.ts` `tick(now)` sets `last = now` and then re-arms through `kick()`, which sets `last = performance.now()` again, so every frame's own work is lost from the next `dt`; heavier frames (held) make a longer turn. Fix: `tick` re-arms `requestAnimationFrame` itself; `kick()` only starts from rest. The `dt` cap goes 0.05 → 0.25 s so a slow frame counts in full (240 Hz substeps keep the spring stable).
2. Check 9 measures what Spec §9 asks (the turn's time); it now sets CPU throttle 4× on each run's page, as on CI, so the bug reproduces locally. No margin change, no retries.
3. M273: reuse #1071's `failHeld` / `forgetHeld`. `SiteMount` makes one `Set` per mount, puts it on each `lost` photo (`Photo.failed`); `engine` passes it to `arrive` as `forced`; `arrive`'s `error` notes the failure by `failHeld` (after a `retry()` it is forced afresh); the unmount calls `forgetHeld(set)`. A real failure (`forced` absent) keeps `note`.

## Touch-set & Test Plan

| Path                                           | Why                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------ |
| `uikit/next/src/shelf/site/reader.ts`          | spring clock                                                             |
| `uikit/next/src/shelf/site/arrive.ts`          | `forced` failures                                                        |
| `uikit/next/src/shelf/site/arrive.test.ts`     | unit: forced noted, kept on askAgain, forgotten; after retry; real stays |
| `uikit/next/src/shelf/site/engine.ts`          | `Photo.failed` → `arrive`                                                |
| `uikit/next/src/shelf/Site/SiteMount.tsx`      | per-mount set, `forgetHeld` on unmount                                   |
| `e2e/kit-next-demo-wait-site.spec.ts`          | check 9 under CPU 4×                                                     |
| `e2e/kit-next-r90-site-lost.spec.ts`           | M273: four pages equal fresh; real failure stays                         |
| `docs/roadmap/P5/demo-wait-site-turn-flake.md` | item                                                                     |

Reuse: `core/arrival.ts` `failHeld` / `forgetHeld` (callers: `ui/Picture/Picture.tsx` `PictureHold`, now also `shelf/site/arrive.ts` + `shelf/Site/SiteMount.tsx`).
