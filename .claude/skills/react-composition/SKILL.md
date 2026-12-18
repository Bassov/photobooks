---
name: react-composition
description: 'SPA React composition patterns for Photobooks — compound components, avoid boolean-prop sprawl, thin UI over domain hooks. Use when designing or refactoring React component APIs, splitting god components, or reviewing composition in Vite+React code. Not for Next.js/RSC.'
---

# React composition (SPA)

Thin UI over pure domain modules in `src/<capability>/` (`.claude/rules/architecture.md`); no domain rules inside JSX.

- **Compound components** / explicit slots, never a prop API that encodes every mode as `showX` / `variant` booleans.
- **Custom hooks** for reusable stateful glue; keep hook surface small.
- **Children / render props** only when composition is clearer than more props.
- **One job per component** (no god components like `App.tsx` owning all features); split when a file mixes layout, I/O, and domain rules.
- **Context** only when more than one subtree uses the value.
