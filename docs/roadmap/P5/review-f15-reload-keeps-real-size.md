# review-f15-reload-keeps-real-size

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item review-f15-reload-keeps-real-size
Status: done

## Scope

Outside code review, finding 15 (verified reading): after a reload `sessionMeta` is empty and the folder manifest's real sizes wait in `pendingMeta`. The cached-thumb hydrate (`restoreAspectFromPreview`) and the display tier (`restoreAspectFromImage`) pass the `hasRealDims` guard because it reads only the flushed `sessionMeta`, and they replace the queued manifest entry: the JPEG thumb wrote its ~320 px SOF size as the photo's size, and a tier aspect left the dims unknown. The manifest then never restores them (`shouldRestoreAspect` only fixed aspect 1), and a real decode is blocked by `hasRealDims`. Placed 24 MP photos got a low-res mark or no ppi at all. Fix: thumbnails and tiers write only an aspect over 1×1 "unknown" dims (rank thumb < manifest < decode); the guards read queued meta too; a manifest entry replaces any session meta without real dims.

- [x] Test: manifest with real sizes (6000×4000) queued in pendingMeta + cached thumb hydrate (320 px) racing it → the session pixel size stays 6000×4000 and resolveSpread gives no low-res mark for a full-page placement; fails on main, passes after.
- [x] Test: a photo whose only known size is the thumbnail's later gets its real decode size and the low-res mark clears (no stuck value for the session).
- [x] e2e: reload a book with a placed large photo and cached thumbs → no low-res mark, inspector ppi ≥ 200 for a full-page placement.
- [x] PR body lists every caller of setAssetSessionMeta / applyDims / hasRealDims as fixed or left out with a reason.
- [x] Finding 11 (restore pacing on 5,000-photo folders) is not in scope; the PR body notes what it should know.
- **Browser check:** e2e `e2e/reload-real-size.spec.ts` (inspector px/ppi chip and its paint after reload).
