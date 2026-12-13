# review-f12b-opfs-eviction

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item review-f12b-opfs-eviction
Status: done

## Scope

Outside review finding #12, part 2 (unverified): the OPFS derived cache (`photobooks-derived`, thumbnails and preview tiers) has no eviction. Its only `delete` caller (`forgetDerivatives`) and `clear` caller (`clearThumbsAndDerivedCacheForTests`) are test-only. Keys hash `sourceRootId + relativePath + byteSize + mtimeMs`, so a changed photo or a new folder binding orphans the old rows, and `derived-cache` spec says such rows "MAY remain until normal eviction", but no eviction exists.

- [x] `createOpfsDerivedCache` keeps stored bytes ≤ a byte budget: a background sweep at start and after puts push the running total past the budget removes the oldest-written files first, down to 90 % of the budget. It skips keys with a put in flight and drops evicted keys from the written-key memo, so `has` / `put` see the miss.
- [x] The size reading is one batched listing in `opfsUsage.ts` (`measureDerivedCacheBytes` reuses it). Sweep work yields between batches of ≤64 file operations (chunked by construction; the test also checks the longest synchronous span).
- [x] Unit tests on the fake OPFS: past the budget stored bytes stay ≤ budget, oldest first (red on main); an evicted entry is a miss and the next put + get returns the re-derived bytes; batches yield.
- [x] PR body: verifier-style result and each `DerivedCache.put` writer (`derivatives/pool.ts`, `editor/thumbCache.ts`, `photo/tierCache.ts`) covered through the adapter, or left out with a reason.
- **Browser check:** none (storage policy, no UI; Settings "preview cache" size reads the same directory).

## Done

Claim holds: on main, 40 puts against a 1140-byte budget left 4560 bytes. Fixed in the adapter (`opfs.ts` + `opfsEviction.ts`, listing in `opfsUsage.ts`); default budget 1 GiB, oldest-written first.
