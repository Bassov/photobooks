# kit-filmstrip-resize-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item kit-filmstrip-resize-flake
Status: done

## Scope

- [x] Flake: `e2e/kit-filmstrip-resize.spec.ts` `demoBook` clicks the old-kit folder picker's Select, then `[role=dialog]` stays at count 1 (#781 run 47582946828; #911 run 47813691747 shard 8/16, the 3840×2160 case). Name the root cause with trace evidence and fix it in the demo or in the helper, if the helper does something a user could not.
- [x] Every other spec using the `demo-add-folder` flow (`git grep -l demo-add-folder e2e/`) is fixed if it shares the bug, or listed in the PR body as not affected, with the reason.
- **Done when:** the root cause is in the PR body with evidence; `pnpm test:e2e:quiet e2e/kit-filmstrip-resize.spec.ts --repeat-each=20` is green locally, with default workers and with `--workers=4`; no timeout raised, no retry added, no assertion removed.
- **Browser check:** none (test-only fix; the kit demo is unchanged).
- **UI kit:** none (no matching component; the old-kit `FolderPicker` in `uikit/src/features/screens.tsx` is unchanged).
