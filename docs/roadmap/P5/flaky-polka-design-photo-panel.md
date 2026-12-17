# flaky-polka-design-photo-panel

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item flaky-polka-design-photo-panel
Status: done

## Scope

- [x] Name why `e2e/polka-design-photo-panel.spec.ts` fails at random (main run 50149869754 shard 6, P4 "a turned frame in crop" line 429, `expect(a.src).toBe(b.src)` at line 267: the pale photo still on the painter fixture's 8 px SVG, the frame's photo on the tier blob), with evidence from the CI log and a repro.
- [x] Fix the test's synchronisation or the product; no retry, longer timeout, skip or looser assertion; `quality/gates.json` untouched.
- **Done when:** cause named with evidence in the PR body; 15 consecutive green runs of the whole spec under CI-like conditions, 0 failures.
- **Browser check:** none (e2e test synchronisation only).
- **Hard nos:** no edit to `quality/gates.json`, `uikit/**`, `src/shelf/**`, polka masters.

## Done

- Cause: the pale photo and the frame's photo read one picture source (`resolveSpreadPreviewUrl` over the same `tierDisplay` store: `usePicture` in `CropHost.tsx`, `usePaper` for the paper), so the product shows one picture. The spec opened crop right after placing the photo, while the frame still painted the fixture's 8 px preview and its tier was on the way, then read the two `currentSrc` in two separate `evaluate` round trips: a tier swap landing between them (or a blob still loading in one `<img>`) left one on the preview. A probe at `expectOnePicture` (P4 × 10, 8 workers) caught both pictures still on the preview, no `data-tier`, in 3 of 40 reads.
- Fix: `expectOnePicture` waits for the frame's tier (`waitForFramePhotosReady`), then for both `<img>` to finish loading what they were given (`complete`, `currentSrc === src`), and reads both in one `evaluate`.
- Second race found on the way (local changed-e2e at load 28, P6/P7 `no photo`): `settled()` took `importRunning === false` as the import's end, but it is false before the import starts too, so `gallery[0]` was still empty. It now waits for the folder's two photos in the gallery first.
- Test file only; 15 × the whole spec (90 tests, 8 workers) with both fixes: 90/90 green; changed-e2e green.
