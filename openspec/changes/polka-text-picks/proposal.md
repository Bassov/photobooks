## Proposal

Roadmap: `docs/roadmap/P5/polka-text-picks.md` (scope / Done when / Browser SoT); UI ref kit `text-frames`.

### Scope out

- The Text panel, part chips, `From photo` (P27d).
- `design/slots/**`, `kitDesign.ts`, `design/{select,size}/**`: used, not edited.

### Delta / Risk

- No spec delta (Design lives in the Designer Spec and its e2e, as P27b).
- Security: the field writes and reads `text/plain` only; a pasted `{tag}` goes through `fieldText`, never as markup.
