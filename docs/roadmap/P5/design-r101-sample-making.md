# design-r101-sample-making

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item design-r101-sample-making
Status: done

Designer parity rd-prod-w2 p1 NOT PASS (M299, M305): the sample trip skips the making and opens unfilled; its tray
tiles show internal ids.

## Scope

- [x] M299: the sample trip takes a chosen folder's making path (Spec rd-prod-w2 §11): the making shows within 1 s of
      the click, a key or a press skips it, and the book opens filled (≥ 80 of 91 placed, > 4 pages). Callers of
      `openSampleBook`: `src/polka/start/useSample.ts` (Start's `Try the sample trip`) and the test seam
      `src/polka/sample/sampleTestApi.ts`; both go through `openSampleBook`, so both are covered.
- [x] M305: a sample tile's tooltip is its file name (`03.webp`), its `aria-label` the kit's description; real
      folder photos keep their file name as the tooltip.
- **Browser check:** `?ui=polka`, `Try the sample trip`: the making plays, then the tray reads `N of 91 placed`
  with N ≥ 80; hover a tile: `03.webp`. e2e `polka-sample-making.spec.ts`.

## Done when

Sample trip: the making on the table within 1 s of the click; after making (or Skip) ≥ 80 of 91 placed and > 4
pages. Sample tile tooltip `03.webp`, aria-label = description. The top bar's `Skip` button belongs to
`src/polka/editor/frame/Bar*` (another lane): out of scope here, named in the PR.
