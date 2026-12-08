# kit-pdf-export-open-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item kit-pdf-export-open-flake
Status: done

## Scope

- [x] `openNewBook` in `e2e/kit-pdf-export.spec.ts` and `e2e/kit-print-presets.spec.ts` clicks each entering control (welcome / library lib-rise buttons, folder picker and Create book AppModal buttons) only once its entry animation has settled, so a press never starts on a frame-0 spot and gets cancelled when the button slides away (CI: "waiting for new-book" until the 30 s timeout on #884, #934, #942).
- [x] Every caller covered: the `beforeEach` of both files and PE4's second `openNewBook`; no bigger timeouts, retries or `force: true`.
- [x] `pnpm test:e2e:quiet e2e/kit-pdf-export.spec.ts e2e/kit-print-presets.spec.ts --repeat-each=10` passes 10/10 locally.
- **Browser check:** e2e only (kit #/demo new-book flow); cause reproduced by holding the picker entry at frame 0 via CDP `Animation.setPlaybackRate`.
