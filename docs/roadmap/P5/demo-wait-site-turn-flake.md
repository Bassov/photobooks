# demo-wait-site-turn-flake

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item demo-wait-site-turn-flake
Status: done

Kit only (new tree `uikit/next/src`, served at `/uikit/`). Part 1: `e2e/kit-next-demo-wait-site.spec.ts` check 9 (Designer Spec rd-demo-book-1 §9 check 9: the turn onto 7–8 with 06 held takes no longer than with 06 there) failed on timing on CI three times (#1068, #1072, main 630ef9f). Part 2: Round 90, Designer parity rd-demo-book-1 p2 Must M273 (hand-off 4.6, 4.7): the site's forced failure (`site-lightbox / A photo that did not load`) stays for the whole document. Designer decision (M268): a failure forced by a scenario is forgotten when that scenario leaves; a real failure stays by address (Spec 4).

## Scope

- [ ] Part 1: the site reader's turn runs on the frames' clock (`shelf/site/reader.ts` `tick`), so a frame with more to do (a held picture's pending request) does not make the turn longer; check 9 runs under a 4× slower CPU, as on CI
- [ ] Part 2 (M273): the site's `lost` photographs are failed on behalf of the mounted site (`core/arrival.ts` `failHeld`) and forgotten when it unmounts (`forgetHeld`, the mechanism of #1071), in `shelf/Site/SiteMount.tsx`, `shelf/site/arrive.ts`, `shelf/site/engine.ts`
- **Browser check:** `/uikit/#/full/site-lightbox?scenario=A%20photo%20that%20did%20not%20load`, then (no reload) `#/full/spread-list-panel?scenario=Book`: no toast `Photos did not load`

## Done when

- Check 9 passes 20/20 with `--repeat-each=20` locally under CPU throttle 4×; held/there numbers before and after in the PR body; no other `kit-next-demo-wait-*` spec regresses
- In one document, after `site-lightbox / A photo that did not load`: `spread-list-panel / Book`, `recents-home / Books`, `pasteboard-workspace / Spread`, `cover-editor / Cover` each equal the same page opened fresh (`data-pic` counts and toasts, 0 toasts)
- A real network failure on the site still stays by address after the site leaves (1 toast on `spread-list-panel / Book`)
- Checks in one new file `e2e/kit-next-r90-site-lost.spec.ts`
