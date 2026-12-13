# New kit components

One folder per component: `<Name>/<Name>.tsx` + `<Name>.css` (spec `rd-foundation` sections 3–4).

- Behaviour, focus and ARIA from `react-aria-components`; looks in plain CSS, tokens only
  (`../styles/tokens.css`). No Tailwind, `cva`, `tailwind-merge` or lucide in this tree.
- Class prefix `pk-`. State selectors: `[data-hovered]`, `[data-focus-visible]` (never `:focus`),
  `[data-pressed]`, `[data-disabled]`, `[data-pending]`, `[data-open]`, `[data-invalid]`,
  `[data-selected]`; a specimen forces a state with `data-force`, written
  `:is([data-hovered], [data-force~="hover"])`.
- The product imports this folder through `src/polka/kit.ts`; it must pass the product's type check
  (`pnpm typecheck`) as well as the kit's.
