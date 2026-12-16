# polka-cover-design-bar

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-cover-design-bar
Status: done

## Scope

P35b of `rd-prod-w5` (spec §6 P35b, Musts G1–G4; §2 R4; §11 the six swatches). D8 override: no interface size, no
125/150 % checks. D9: book faces stay Inter, Lora. On the new editor's Cover screen the bar's `Design` and `Colour`
groups (KC3's `off` until now) are on: a design pick sends `setCoverStyle { design }`, a colour pick
`setCoverStyle { backFill }`; the faces take the core's design (`designOf`, R4) and tone (`stampOn`, `titleInk`).
UI ref `uikit#/feature/cover-editor` (designs, colours, "Dark colour: …" scenarios).

- [x] `src/polka/cover/colours.ts` (+ test): the six swatches `#3e3c3b` (the product's own) and the kit's
      `#1f5a73`, `#829394`, `#cdb88f`, `#eee6df`, `#1d1d1f`; a book saved with another colour shows it first.
- [x] `src/polka/cover/coverModel.ts` (+ test): the kit's design letter ↔ the book's word both ways (`designOf`
      read by R4, a pick written as a word); the cloth's stamp from the core.
- [x] `src/polka/cover/CoverScreen.tsx` (+ test): the two groups on; a pick is one `Cover style` step; a pick while
      a mark stands (photo selected, text typed) redraws at once.
- [x] `src/polka/cover/coverDesign.parity.test.ts`: the core's rules against the door's (`setTitle`, `emWidth`,
      `titleCq` via the title size, `titleColour`, `spineType`) on 4 designs × 6 colours × 5 titles × 3 spine widths.
- **Browser check:** `e2e/polka-cover-designs.spec.ts` at 1440 × 900 against
  `/uikit/#/full/cover-editor?scenario=<name>&still=1` (rects within 0.5 px): G1 "Cloth with a photo, no photo",
  "Title band, no photo", "Type only" and each design with a photo; G2 the "Dark colour: …" scenarios on `#1d1d1f`
  and `#1f5a73`: the words' tone, the ring, the bar's swatch ring, with paint checks; G3 a design pick and a colour
  pick are one undo step each; G4 a book with no `design` opened and closed saves no new bytes.

Lane boundaries: the files above, `e2e/polka-cover-designs.spec.ts`, `src/polka/kitDesign.ts` door lines if needed.
Off limits: `src/core/**`, `src/editor/**`, `uikit/**`, `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`,
`knip.json`, `src/polka/README.md`, `src/polka/editor/**`, `state/{view,toasts,carry,replace}.ts`,
`src/polka/{start,finish,settings,preview}/**`, `src/shelf/**`, `src/site/**`, `frame/barModel.ts`,
`vite.config.ts`, `openspec/specs/**`. A core or kit gap goes in the PR body.

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, unit tests green, stryker ≥85 on own files.
- `e2e/polka-cover-designs.spec.ts` covers G1–G4 and passes; `e2e/polka-cover*.spec.ts` still green;
  `pnpm test:e2e:changed:quiet` green.
- The PR body lists each Must with its test and any kit / door / core gap left out.

## Done

G1–G4 in `e2e/polka-cover-designs.spec.ts`; the core ↔ door parity on 360 cases. Left out (PR body): back-to-back
picks of one group coalesce into one step (`src/editor/bookHistory.ts`); the kit's five swatches are not on a door
(kit `demo/`), so `colours.ts` holds them under a one-file `css-tokens` book-content exemption.
