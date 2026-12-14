# polka-layouts-suit

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-layouts-suit
Status: done

## Scope

P15a of `rd-prod-w2` (lane `layouts-core`), core only, no UI; the caller is P15b's layouts bar.

- [ ] `src/core/templates/suits.ts`: `layoutsThatSuit(book, spreadIndex, photos, saved)` returns the ranking `bestLayout` computes, in order, `bestLayout` first, near-duplicates merged by geometry (Owner 2026-11-02).
- [ ] `src/core/templates/shuffle.ts`: `nextShuffle(current, suits)` gives the next of that list after the current, round; a layout not in the list starts at the first (never repeats before all were shown, same on every run).
- [ ] `best.ts` shares its ranking; `best.test.ts` stays unedited and green.
- **Browser check:** N/A (core only; P15b wires the bar).

## Done when

Unit + property tests prove Shuffle from the first walks every layout once, then returns, deterministically; `pnpm typecheck`, `pnpm deps`, `pnpm knip` green.
