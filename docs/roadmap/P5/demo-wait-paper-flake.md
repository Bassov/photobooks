# demo-wait-paper-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-wait-paper-flake
Status: done

Bug from CI: `e2e/kit-next-demo-wait-paper.spec.ts` check 2 («the picture fades in over 240 ms and nothing moves») went red on unrelated PRs #1086 and #1094 (run 49097081487, e2e 5/16): every opacity sample was already `1`. Kit item #1064 demo-wait-paper.

## Scope

- [x] Kit `Picture` (`uikit/src/ui/Picture/Picture.tsx`): the "complete before the first paint" shortcut (`data-still`, no fade) runs only at an element's first commit with an address; a later render that lands after the file is in (`complete`) but before its `load` task no longer skips the fade of a picture that waited on screen
- [x] Unit: `Picture.test.ts` draws a waiting picture again while it is `complete` and not loaded; it still fades
- [x] e2e check 2: the sampler and the transition listeners run in the page before the photo is released (handshake, not a race); the fade is one `transitionrun` → `transitionend` with `elapsedTime` 0.24
- **Browser check:** `/uikit/#/full/pasteboard-workspace?scenario=Spread` with 05 held, then released: 05 fades in over 240 ms

## Done when

- `pnpm exec playwright test e2e/kit-next-demo-wait-paper.spec.ts --repeat-each=30` 30/30 green, also with `--workers=4`
- Every other caller of the same fade/wait path is checked; the PR body lists each as fixed or not affected
