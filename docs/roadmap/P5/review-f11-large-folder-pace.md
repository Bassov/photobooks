# review-f11-large-folder-pace

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item review-f11-large-folder-pace
Status: done

## Scope

- [x] Large folders list and get their real sizes back in a few seconds (review finding 11: 5,000 photos took ~21 s to list and ~83 s to restore sizes after a reload), still without long tasks from our code: the `bookStore` gallery / session-meta flush replaces the fixed count per frame (`GALLERY_FLUSH_CHUNK = 4`, `META_FLUSH_CHUNK = 1`) with a batch that adapts to a per-frame time budget measured after the synchronous store subscribers ran.
- Done when: a unit test with 5,000 gallery entries and 5,000 manifest sizes lists the gallery and restores every size within ≤ 300 frames each (main: ~1,250 and ~5,000); `PERF_BUDGETS` unchanged and the perf/LoAF e2e gates stay green; manifest sizes still win over thumbnail sizes (finding 15 test); ≤ 6 product source files.
- **Browser check:** e2e `filmstrip.spec.ts` frame-budget gates and `import-folder-loaf.spec.ts` stay green.

## Done note

Unit (fake rAF): 5,000 entries list in 25 frames (main 1,250) and 5,000 manifest sizes restore in 84 frames (main 5,000). A one-off local run imported 5,000 PNGs under 4× CPU throttle. It took 11.5 s to list them (main 42.6 s), each flush took p50 10.7 / p95 16.7 / max 33 ms (main 18.5 / 48 / 95 ms), and the run logged 6 LoAF entries (main 255). Most of the per-flush cost on main was `addToGallery` and the flush copying the gallery and asset map once per id; both now copy once per batch.
