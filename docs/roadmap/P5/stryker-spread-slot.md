# stryker-spread-slot

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item stryker-spread-slot
Status: done

## Scope

Nightly `stryker-full` on main is red (run 50015420079, 2026-12-17): shard 9's dry run fails
`Spread panel slot > draws nothing with no spread open` with `Cannot read properties of null (reading 'useMemoCache')`,
so the shard writes no report and `merge` exits 1.

- [x] Name the cause (why it passes in `checks` and fails under Stryker) in the PR body.
- [x] `src/polka/editor/design/panel/slots/Spread.test.tsx` renders the slot instead of calling it as a plain
      function; never a retry, skip, timeout or Stryker config change.
- [x] Every `src/**/*.test.tsx` / `*.test.ts` that calls a component as a plain function, or a hook outside a render,
      is fixed or listed in the PR body with the reason it is not affected.
- **Browser check:** none (test-only change).

## Done when

- Cause named in the PR body.
- The test passes, and the Stryker dry run over shard 9's files passes locally.
- No mutation-score threshold, Stryker config or test timeout changed.
