# polka-master-texts

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-master-texts
Status: done

## Scope

P32b of Designer Spec `rd-prod-w4` §7 (Musts E6, E7, the text part of E9, E10; E1–E5, E8 merged with P32a #1337),
lane `master-edit`, after P32a, w3's P27d, P25b. UI ref: kit `parent-spreads` "Item selected", "Item selected at
Fit", "Item selected at 260 %", "Chapter title typed in", "Item typed in", "Item's words picked", "A text drawn on a
master". D8: no interface size, no 125/150 % checks. D9: book-page fonts Inter, Lora; never raise missing Cyrillic.

- [x] `masters/edit/{textPanel,textRules}.ts` (+ unit tests): a selected text on a master's page gets wave 3's Text
      and Frame sections under the header `Text` / `Master A, left page`; Insert offers `Title` and `Spread`; a part
      makes the text live with no photo; `From photo` off with the kit's words; the Text tool draws on the master
      (a click 60 × 14 mm, P27b).
- [x] Wave 3's hosts take the master's id: typing, the panel's pick, move and size look the spread up with the
      engine's `editableSpread` (each a one-line route, listed in the PR body).
- [x] Engine: `{spread}` on a master's own page reads the pages of the first spread that takes it, `Spread` when none
      does; `setTextLive` on a master makes the template with no anchor (`layout-geometry` delta).
- [x] `e2e/polka-master-texts.spec.ts`: E6, E7, E9 (text part), E10, the live parts, click = 60 × 14 mm, `From
photo` off.
- **Browser check:** `?ui=polka&testLibrary`, Design, a spread tag's `Edit master A`; Text tool click on the paper:
  a 60 × 14 mm frame typed in; select it: `Text` / `Master A, left page` with Text and Frame sections; Insert `Spread`
  reads the first taking spread's pages; drag it: the spreads of master A follow.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, lint (complexity ≤ 15), unit tests green,
stryker ≥ 85 on own files; `e2e/polka-master-texts.spec.ts` covers E6, E7, the text part of E9, the live parts, the
click size, `From photo` off, and E10's behaviours of `parent-spreads-inspector` (but MS7, MS8),
`parent-spreads-guides` (6), `master-spread-both-pages` (1), `parent-spreads-perf` (3); `pnpm test:e2e:changed:quiet`
green; the PR body lists each Must with its test and every caller routed.
