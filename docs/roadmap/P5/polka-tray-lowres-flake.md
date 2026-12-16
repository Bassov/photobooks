# polka-tray-lowres-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-tray-lowres-flake
Status: done

## Scope

- [x] `e2e/polka-tray.spec.ts:397` (T4, `.pk-tray-qlink` `2 low-res` right after `makeBook`) fails intermittently in CI (#1259 once, #1261 run 49679642544 twice, shard 4/16): the cause in the tray's low-res count path in `src/polka/**` is found and fixed in the product, with no looser timeout, retry, sleep or weaker assert.
- [x] Every other reader of the same low-res / photo-size source (product surfaces and specs) is checked for the same race and listed in the PR body as fixed or left out with a reason.
- **Done when:** the cause is named in the PR body with evidence; T4 passes 30/30 locally with `--repeat-each=30` at CI-like worker load; a local reproduction before the fix or the reason it is CI-only.
- **Browser check:** none beyond T4 (the counter's text is the user-visible result).
- **Hard nos:** `src/polka/editor/spread/**`, `slots/Plan.tsx`, `slots/Sheet.tsx`, `src/polka/kitBook.ts`, `knip.json`, `scripts/check-polka-tree.mjs`, `src/polka/editor/layouts/**`, `src/polka/**/finish/**`, `src/shelf/**`, settings/hosting, `scripts/e2e-related.mjs`, kitDesign.ts / kitMasters.ts / `uikit/**`.

## Done

- Cause: `TrayHost` recounted only on a new `book`, relink map or thumb generation. Decoded sizes land as a meta-only bookStore publish (same `book` object; the flush is rAF/quiet-deferred) and print-profile changes publish the same way, so when the last small photo's thumb landed before its size the counter stayed at `1 low-res`. The tray now also subscribes to `sessionMeta` and the print profiles. A unit test (size lands, book unchanged → `2 low-res`) failed before the fix. T4: 30/30 at 8 workers after the fix; the pre-fix tree also passed 30/30 locally (the thumb-before-size order needs CI's load).
