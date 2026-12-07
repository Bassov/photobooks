# rd-demo-session

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-demo-session
Status: done

## Scope

Redesign program stage `rd-demo`, item X1 (the first of the stage): the demo's models, kit only, new tree
`uikit/next/` only, no UI. Design: the Studio hand-off `rd-demo` 4.2–4.5 (`_demo.js` `PLACES`, `SAY`) and the
Designer spec `rd-demo` (0, 2, 4.1, 4.4 texts, 4.5 the `WalkContext` shape only, 6 X1, 7 X1). Owner decisions D8 (no
interface size), D9, D10.11 (the session carries frames and photos only). Not here: the strip, the page, any stage's
wiring (X2–X13).

- [ ] `demo/places.ts`: the eleven places in the walk's order with the rule before `Unsupported browser`, each
      place's page in the kit, `placeOf(session)` as spec 4.1 (the making reads `First run` only while the session
      has no book)
- [ ] `demo/say.ts`: the twelve texts letter for letter as `_demo.js` `SAY`; note or standing line; `leaves` names
      the host of the link it is said for
- [ ] `demo/session.ts`: one in-memory session (a module store read through `useSyncExternalStore`, nothing
      written to storage), `startOver()` (with the note `over`), `jump(place)` per the spec 4.1 table from the
      sample state (library `Pictures / Polka` with its nine books, all published, hosting connected, the Oahu
      book open)
- [ ] `demo/walk.ts`: `WalkContext` (`null` outside the demo) with one call per join of spec 4.5, `useWalk()`
- [ ] `demo/book.ts`: `OpenBook`, `emptyFrames(open)`, `factsOf(open)`, `secondTitle` (`Oahu, February 2026 (2)`,
      then `(3)`)
- [ ] Unit tests beside the models; the root Vitest `include` takes `uikit/next/src/**/*.test.ts` (the kit had no
      unit tests before, so nothing ran them)
- **Browser check:** none (no UI); `/uikit/next/#/` and every `#/screen/*` open as before.
- **Done when:** unit tests green: `placeOf` for every row of spec 4.1; `jump` then `startOver`; the twelve texts
  equal `SAY` letter for letter; `leaves` with another host; `secondTitle` (2), (3). No stage demo, `kit/**`, page
  registry or e2e changes; existing `e2e/kit-next-*` unaffected; `uikit/src/**` untouched; `pnpm uikit:build &&
pnpm uikit:qa:quick` green
