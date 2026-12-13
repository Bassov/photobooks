# review-f16-worker-respawn

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item review-f16-worker-respawn
Status: done

## Scope

- [ ] Outside review finding #16 ("a worker that fails once is never replaced"), verify first, then fix. A worker that fails once (`error` / `messageerror` event, script missing after a redeploy, no reply) is replaced on the next use, and a request to it never hangs forever: opening books and decoding photos keep working after one worker failure. Cited: `src/project/fsa/bookLoadWorkerClient.ts`, `src/photo/assetPool.ts` decode slots, `src/lib/staleChunkReload.ts`; reuse the respawn pattern of `src/derivatives/pool.ts` (terminate, drop, create lazily on the next request). Cover every other `new Worker(` caller in `src/` or say why it is left out.
- **Done when:** per worker client a unit test fires the worker's `error` (or makes it never reply) and asserts the pending request rejects and the next request goes to a fresh worker and succeeds; it fails on main and passes after. Requests pending at the moment of failure are rejected, never left pending. Existing book-open and photo unit / e2e tests stay green. PR body: verifier-style result (holds / narrower / does not hold), each `new Worker(` caller fixed or left out with a reason.
- **Browser check:** none (worker failure is not reachable from the UI; unit tests drive it).
