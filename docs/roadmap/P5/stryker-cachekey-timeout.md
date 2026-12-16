# stryker-cachekey-timeout

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item stryker-cachekey-timeout
Status: done

## Scope

- [ ] The memo eviction test (`src/assets/cacheKey.memo.test.ts`, "drops only the oldest digest once the memo is full") stops filling the production-sized memo (16 384 SHA-256 hashes), which timed out the nightly `stryker-full` dry run on shard 3. The memo moves into `createDigestMemo(max)` (`src/assets/digestMemo.ts`); `cacheKey.ts` keeps one instance capped at 16 384 and the test fills a memo of 4. It still pins: the oldest entry goes first, one entry per overflow, the rest stay hits. No timeout raised; no stryker config or workflow edits.
- **Done when:** the eviction test runs in <200 ms in plain vitest; it goes red when eviction order is broken on purpose; typecheck + unit green; `pnpm stryker:diff` on the change passes its dry run.
- **Browser check:** none (test-only timing; no UI).
