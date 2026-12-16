# cover-band-drop-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item cover-band-drop-flake
Status: done

## Scope

- [x] `e2e/cover-editor.spec.ts:201` "a drop on the front wrap band sets the cover photo; the back band refuses it" (red on #1274 run 49762843575 shard 3/16 and #1250; `hit[0]` was `cover-sheet` while `data-photo-id` already read `painter-b`): find the cause (product or test) and fix it; the `cover-front-photo` paint check stays.
- [x] The same immediate `elementsFromPoint` read after a cover drop in the other `e2e/cover-*.spec.ts`: fixed the same way or listed in the PR body with a reason.
- **Done when:** `pnpm exec playwright test e2e/cover-editor.spec.ts --repeat-each=20` passes 20/20 locally (count in the PR body); the cause is named in the PR body with a reproduction from before the fix.
- **Browser check:** none (old-tree cover editor e2e).
- **Hard nos:** no edit to `src/polka/**`, `src/shelf/**`, `uikit/**`, `e2e/polka-*.spec.ts`, `openspec/specs/site-viewer/spec.md`; no fixed timeout; no loosened assertion.

## Done note

Cause: the canvas front took its URL from the filmstrip thumb cache only, so a swapped-in photo whose thumb was not yet published left the front with no photo element (bare cloth plus the drop hint) until the thumb landed. Under CI load painter-b's thumb decode was still queued at the drop. Reproduced before the fix by holding painter-b's worker results until 1.5 s after the drop: `hit[0]` received `cover-sheet`, as in CI. Fix: `CoverCanvas` keeps the previous photo on the front until the new URL arrives; a removed photo is not held. cover-editor.spec.ts --repeat-each=20 --workers=1: 100/100.
