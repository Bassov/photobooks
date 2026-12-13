# review-f12a-bounded-caches

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item review-f12a-bounded-caches
Status: done

## Scope

Outside review finding #12, parts 1 and 3 (part 2, OPFS cache eviction, is item f12b): memory does not grow without limit in a long editor session. The preview-tier buffer cache (`lastTier` in `src/photo/tierCache.ts`) is bounded like the neighbouring URL cache (same LRU, cap 48), and hot-path handler measures (`src/perf/measureHandler.ts`, every pointer move / drag-over / wheel) do not pile up in the performance timeline. Verify first, then fix every caller.

- [x] Unit test: requesting more than `TIER_CACHE_CAPACITY` distinct tiers keeps at most the cap of tier buffers; an evicted tier is re-produced correctly on its next request (fails on main)
- [x] Unit test: 1,000 calls through a measured handler leave at most 1 measure entry in the timeline (fails on main)
- [x] Perf gates keep their handler data (read through `window.__photobooksPerf`, not the timeline)
- **Browser check:** none (no UI change); perf gates in e2e read the same hook
- **Done when:** both tests pass; perf gates stay green; PR body lists a verifier result per part and each `measureHandlerSync` caller
- **Hard nos:** no `uikit/**`, no edits in the brief's off-limits lane files, no second LRU implementation
