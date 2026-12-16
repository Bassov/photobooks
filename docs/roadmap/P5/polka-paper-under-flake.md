# polka-paper-under-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-paper-under-flake
Status: done

## Scope

- [x] `e2e/polka-paper-under.spec.ts:126` U2 "with none, no layer and the old tree paints as before" (red on #1201, #1206, #1269, #1272, #1273 run 49744307830 shard 11/16; line 145, two byte-compared shots of the pair differ): find the cause (product race or a shot before the paint settles) and fix it; the byte-for-byte assertion stays.
- [x] The same shoot-before-settled pattern in the spec and in `e2e/polka-crop.spec.ts:287` C1 (red once on its ±2 channel check, line 359): fixed the same way and listed in the PR body.
- **Done when:** `pnpm test:e2e:quiet e2e/polka-paper-under.spec.ts --repeat-each=10` passes locally (count in the PR body, with how the failure was reproduced); PR body: cause, fix, each changed assertion.
- **Browser check:** none (e2e and the paper's test page only).
- **Hard nos:** no edit to `src/polka/editor/design/**`, `kitDesign.ts`, `src/polka/editor/layouts/**`, `src/shelf/**`, `src/site/**`, `src/polka/cover/**`, `state/replace.ts`, `src/polka/editor/masters/**`, `slots/Masters.tsx`, `plan/PlanHost.tsx`, `uikit/**`; no loosened assertion.

## Done note

Cause: the test page's photos decoded after the first raster; Chromium then re-rasters only the photo's rect, and the turned frame's border edges there anti-alias apart from a whole raster (415 px, ±16), stable for seconds, so new and plain differed byte for byte (5/10 U2 red at --workers=6). Fix: loadPaperTestBook decodes each photo before the page draws; assertion unchanged. C1 reads its pixels after restingAll on the table, ring, line and corners. paper-under --repeat-each=10 --workers=6: 30/30; polka-crop --repeat-each=3: 54/54.
