# rd-demo-r69-note

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-demo-r69-note
Status: done

## Scope

Redesign program stage `rd-demo`, round 69 (Designer parity 2026-12-08 17:58, NOT PASS; M227, called M224 by the Designer), kit only, new tree `uikit/next/` only. The strip line's note `library` goes after 6 s, but `Its page in the kit` → Back (or `Full view` → Back) shows the same note again for 5988 ms: the strip timed the note in its own state, which starts over when the strip mounts again. Hand-off 4.4: a note stands 6 s once; coming back finds no note.

- [x] M227: `demo/session.ts` `say` keeps a note's end time (`Said.ends`, 6 s after it is said) and takes the note off the session's line when it ends (unless another note replaced it); a standing line (`site`, `unsupported`) has no end. `Strip/StripLine.tsx` shows the session's note with no timer of its own, so every remount (a kit page → Back, `Full view` → Back) finds the note gone, or standing only for what is left of its 6 s; a jump and `Start over` already replace the line, a reload starts the first run. Every note kind (`library`, `photos`, `drop`, `allow`, `pdf`, `folder`, `hosting`, `leaves`, `make`, `over`) goes through `say`
- [x] `demo/session.test.ts`: the stored end time, the note dropped at 6 s, a note said again keeps its own end, a standing line has none
- [x] `e2e/kit-next-demo-r69-note.spec.ts` (1440 × 900, clock paused): `library` shown, gone at 6 s (± 150 ms); after `Its page in the kit` → Back and `Full view` → Back no note (no words, no `data-key`, no ink painted in the line) for 1 s; a note standing at Back keeps only what is left of its 6 s
- **Browser check:** `/uikit/next/#/demo` at 1440 × 900: `Choose the library folder…`, wait 6 s, `Its page in the kit`, Back: the line is empty
- **Done when:** the new spec and the changed demo specs green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
