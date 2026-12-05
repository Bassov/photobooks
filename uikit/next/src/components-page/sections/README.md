# Components page cards

One file per card: `<nn>-<name>.tsx`, collected by `import.meta.glob` in `../sections.ts` and ordered
by `<nn>` (spec `rd-foundation` section 5). Each file exports `card` (`CardMeta`: id, title, group,
span, note) and the card's body as the default export. Specimens are the real components from
`../../ui/` with `data-force`; nothing is drawn by hand.
