## Proposal

Roadmap: `docs/roadmap/P5/polka-hosting-machines.md` (Spec `rd-prod-w7` §4 P45a, U1–U7).

### Scope out

- No UI, no caller (P45b/P45c mount it); old hosting screens, `src/publish/**` unedited.

### Delta / Risk

- `warn`: row 6 only, the setup token left undeleted → HS12. `cors-pending` fails; new address is `freshAddress`. No `Studio:` gap.
- Security: the setup token and the R2 secret never enter state, thrown messages or `console` (U3).
