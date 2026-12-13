# design-r93-making-pace

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r93-making-pace
Status: done

## Scope

- [x] Round 93 M281 = switch-accept hand-off C6: the making takes 24.3 s in `#/demo` (91 photos). In the kit
      (the demo and the `book-making` pages) one photo is read every `clamp(25, 3000 / photos, 200)` ms
      (91 → 33 ms, 3.0 s; 38 → 79 ms; 10 → 200 ms). Landing (420 ms each, spring), sorting and "into the book"
      stay. The whole making ≈ 8 s. Skip, a key or a click still end it at once. Kit only; the product reads at
      disk speed.
- **Done when:** unit test of the pace function (the three cases + bounds); e2e times `#/demo` from
  `Choose a photo folder…` to the bar waking: ≤ 10 s (was 24.3); Skip still ends at once.
- **Browser check:** `/uikit/#/demo`: choose the library, then `Choose a photo folder…`: the sheet fills in ≈ 3 s,
  sorts, flies into the book, the bar wakes in ≈ 8 s.
- Lane: `uikit/src/book/Making/**`, `uikit/src/book/demo/making.ts` (pace), `e2e/kit-next-book-making*`. Kit only
  (phase K): no product `src/**`, registries, `uikit/src/ui/**`, `styles/**`, other Round 93 lanes.

## Done

`readMs(photos)` in `uikit/src/book/demo/making.ts` (unit `making.test.ts`) sets the kit's pace; `MakingDemo` reads
drift-free (the n-th photo due n × pace after the reading began) and a making from its first photo (the demo's new
book) holds no empty still. `e2e/kit-next-book-making-pace.spec.ts` times `#/demo` (≤ 10 s) and `Skip`.
