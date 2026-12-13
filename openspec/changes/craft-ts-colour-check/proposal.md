## Proposal

Roadmap: `docs/roadmap/P5/craft-ts-colour-check.md` (scope / Done when / Browser / Perf SoT).

### Scope out

- No new tokens and no visible colour change; font-size / radius in TS strings stay unchecked.
- Off-limits lane files (print / site settings, `src/site/**`) are baselined, not edited.

### Delta / Risk

- Tailwind theme utilities (`bg-accent`, `ring-muted-foreground`, `outline-mark`) replace arbitrary hex classes; each resolves to the same hex, so e2e paint pins stay.
