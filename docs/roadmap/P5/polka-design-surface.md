# polka-design-surface

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-design-surface
Status: done

## Scope

P22a of Designer Spec `rd-prod-w3` §4, §6 with `rd-prod-w4` §2's correction (Arrange ↔ Design on the whole book
keeps the whole book). UI ref: the bar and frame of every Design page of the kit (`#/demo` Design). D8: no
interface size. D10.6: `hand` is never set.

- [ ] `src/polka/editor/state/mode.ts` (`mode: "arrange" | "design"`, `setMode`); `slots/Design.tsx` mounts
      `design/DesignHost.tsx` in place of the Arrange spread slot when the mode is `design`.
- [ ] `design/DesignHost.tsx`: kit `DesignTable` + `Layers` over `Paper` (P09b's table and camera), props
      `spreadId`, `band`, `bar`, `panelRest`, `headerOf`; the §4 slots as stand-ins.
- [ ] `design/DesignBar.tsx` + `design/designView.ts`: Arrange/Design switch, P12's pager and `Back to the book`,
      Select/Frame/Text over `editorToolStore` (V, F, T), Grid/Guides/Snap/Rulers (session defaults: on, on, on,
      off), kit `ZoomItem` over the camera.
- [ ] `design/state/{held,typing,crop}.ts`: the §4 APIs only.
- [ ] One line in `frame/barModel.ts`: `design` on, the mode from the store.
- [ ] Musts: (1) a spread keeps its spread and picked photo frame both ways (back to Arrange narrows to one photo
      frame or none); (2) the whole book stays the whole book; (3) bar parts, view defaults, zoom item; `H` never
      sets `hand`. Paint checks at 1440 × 900 and 1024 × 768 in `e2e/polka-design-surface.spec.ts`.
- **Browser check:** `?ui=polka&testLibrary`, open a spread, pick a photo, click `Design`: the same spread on the
  table, the frame picked; press F, T, V; toggle Rulers; zoom with Ctrl +; back to Arrange; on the whole book
  click `Design`: still the whole book.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, unit tests green, stryker ≥ 85 on own files;
`e2e/polka-design-surface.spec.ts` covers Musts (1)–(3) and passes; `e2e/polka-spread-arrange.spec.ts`,
`e2e/polka-photo-bar.spec.ts` and the whole-book spec still green.
