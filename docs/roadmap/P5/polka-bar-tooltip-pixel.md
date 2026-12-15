# polka-bar-tooltip-pixel

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-bar-tooltip-pixel
Status: done

## Scope

- [x] Find why the editor bar's Undo tooltip lands 1 px off the kit's place on some CI runs (`e2e/polka-editor-bar.spec.ts` E4: `tooltip dx: -88.5 vs -89.5`, limit 0.5; #1197 run 49424910407, #1196 run 49436926498) and fix the cause so the product and the kit land on the same place every run. The 0.5 limit and the test stay.
- [x] Every caller of the broken path (Tooltip users in `uikit/src` and `src/polka`) is fixed by the one change or listed in the PR body with why not.
- **Done when:** `pnpm exec playwright test e2e/polka-editor-bar.spec.ts --repeat-each=5` passes locally (25+ runs of E4, 0 fails); the PR body names the cause with measured numbers before/after; specs that `git grep -l` finds for any changed class / CSS property stay green.
- **Lane:** `uikit/src/ui/Tooltip/**`, `e2e/polka-editor-bar.spec.ts`, product bar control files under `src/polka/frame/**` (not `barModel.ts`).
- **Hard nos:** no interface size change; no loosened limit.
- **Browser check:** hover Undo after an edit in the product and in the kit "Whole book" bar; the tooltip sits at the same offset from the control.

## Done

The keys' face (Geist Mono, a block face) loaded on first use, so the first keyed tooltip opened at the fallback's width (210.75 px, offsetWidth 211, Undo dx −88.5) and moved a pixel when the face came (213 px, dx −89.5); `fonts.ready` could resolve before that load, so E4 read either place. The kit `TooltipTrigger` now starts the face's load once per page (`uikit/src/ui/Tooltip/keyFace.ts`); E4's `tipOf` waits for the tooltip's own faces and asserts it first stands where it rests.
