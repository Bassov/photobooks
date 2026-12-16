# stryker-firstrun-a02

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item stryker-firstrun-a02
Status: done

## Scope

- [ ] The nightly `stryker-full` dry run on shard 3 failed `FirstRunScreen.test.tsx` "A02: the folder is read with the button off, then no photos until Back": a focus check read `<body>`. Cause: the no-photos screen moves focus in a passive `useEffect` (`NoPhotos.tsx`). After the second folder is pressed, the update lands outside `act`, so React runs that effect in a later scheduler task. `findByText` resumes the test on a `setTimeout(0)`, which runs first when the loop is slow. The test now waits for the focus with `waitFor`, at both no-photos focus checks. The other `src/polka/**` focus asserts are surveyed in the PR body. Product focus is unchanged: it lands one task after paint, which no user can see. No timeout, retry, skip, stryker config or threshold change.
- **Done when:** the test passes 20/20 under load locally; the shard-3 Stryker dry run passes (local or a `stryker-full` workflow run on the branch); typecheck + unit green.
- **Browser check:** none (test-only synchronisation; no UI change).
