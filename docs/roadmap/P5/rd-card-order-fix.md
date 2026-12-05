# rd-card-order-fix

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-card-order-fix
Status: done

## Scope

Red main fix (kit-only): two Components page cards of the new kit share the file prefix 255
(`255-index-shot.tsx` from F14 #769 and `255-photo-bar.tsx` from R8 #773), so the glob order puts the
photo bar between "Screen shot on the index" and "In the bar and at a page's end", and
`e2e/kit-next-links-cards.spec.ts` "the three cards follow their named cards" fails on main.

- [ ] The photo bar card moves to a free number after 257-bar-ends (`258-photo-bar.tsx` + `.css`), every
      reference to the old name follows; the card's content stays as is.
- [ ] `e2e/kit-next-links-cards.spec.ts` and `e2e/kit-next-frame-photobar.spec.ts` pass at 1440×900; the
      F14 order check stays as strict.
- [ ] One check (in `e2e/kit-next-tree.spec.ts`) fails when two card files share a number prefix and passes
      on the branch; the sections README states the rule.
- **Browser check:** `/uikit/next/#/components` at 1440×900: Toolbars, Screen shot on the index, In the
  bar and at a page's end, then Photo bar.
