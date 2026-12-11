# demo-rulers-on

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-rulers-on
Status: done

## Scope

- [ ] In the new kit's `#/demo` Design starts with Rulers on (Designer Spec demo-behaviour 3.4, B4): `demo/parts/DesignPart.tsx` starts `DesignDemo` with `ALL_VIEWS`; `DEFAULT_VIEWS`, the feature pages, the stills and the Masters place are unchanged. A guide pulled from a ruler with Guides off turns Guides on at the first move (landed in demo-guide-shows); `…` › `Settings` in Design and in a master being edited opens Settings and its way back returns (landed in demo-walk-joins). The rulers' paint (base `svg` rule sizing the ruler svg 16 × 16) is demo-rulers' `Rulers.css` fix.
- **Browser check:** `e2e/kit-next-demo-fix-rulers-on.spec.ts` at 1440×900: Design opens with Rulers pressed and ink in both ruler bands; with Guides off a pull from the top ruler shows the guide during the move and leaves Guides on; `…` › Settings in Design and in master A opens Settings on top, `‹ Back to the book` returns to Design / Masters.
