# review-f18b-test-hooks-off-prod-path

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item review-f18b-test-hooks-off-prod-path
Status: done

## Scope

- [ ] Review finding 18, part b. An unsupported browser reaches the unsupported surface through a production project-session API (`enterUnsupportedSurface`), not `setSurfaceForTests`. A unit test shows the surface ends on `unsupported` without the test hook. Every production caller of a `*ForTests` / `*_FOR_TESTS` hook in `src/**` is fixed or listed in the PR body with a reason. A unit guard fails when a production module outside a short allowlist uses another module's test hook.
- [ ] `src/assets/fsa/handles.ts` and `src/project/session/browserSourceRootHandles.ts` are mutated again: their stryker excludes and `quality/gates.json` `temporaryExcludes` entries are removed, and unit tests take both files to at least the diff threshold (85). The PR body gives the scores.
- **Browser check:** the product unsupported-browser specs (`e2e/library-screens.spec.ts`) and `e2e/kit-next-start-unsupported` stay green.
