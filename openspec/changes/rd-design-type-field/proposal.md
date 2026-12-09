## Proposal

Roadmap: `docs/roadmap/P5/rd-design-type-field.md` (scope / Done when / Browser SoT); Spec `rd-design-2-1` 1.6, TX20.

### Scope out

- The page's pick model, `pickRows.ts`, `DesignSurface.tsx`, `TextFrame/**` (D28/D29).
- Master and cover files: they share `useTyping` and `Inspector.css` as is.

### Delta / Risk

- e2e: TX20 happy, TX13 field ↔ page interact; no chip picked → no `data-picked` (empty).
