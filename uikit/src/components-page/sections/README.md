# Components page cards

One file per card: `<nnn>-<name>.tsx`, collected by `import.meta.glob` in `../sections.ts` and ordered
by `<nnn>` (spec `rd-foundation` section 5). Numbers leave room: the group's hundred (Foundations 1xx,
Actions 2xx, Fields 3xx, Feedback 4xx, Overlays 5xx), cards 10 apart in drawn order (Buttons 200,
Sizes 210, Icon buttons 220, Toggles and tabs 230, Links 240, Toolbars 250); a card that follows
another takes a number between (245). Each `<nnn>` is used by one card only: two cards on one number
sort by name and break the drawn order (`e2e/kit-next-tree.spec.ts` checks it).

Each file exports `card` (`CardMeta`: id, title, group, side `row` if it has one, span, note) and the
card's body as the default export. The side list is built from the cards, so a new card edits nothing
else. Lay specimens out with `../specimens.tsx` (`Matrix`, `Line`, `Cell`). Specimens are the real
components from `../../ui/` with `data-force`; nothing is drawn by hand.
