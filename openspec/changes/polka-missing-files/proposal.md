## Proposal

Roadmap: `docs/roadmap/P5/polka-missing-files.md` (scope / Done when / Browser). UI ref `missing-files`.

### Scope out

- Old `RelinkDialog` / `RelinkHost`, `e2e/missing-assets-relink.spec.ts`, `src/editor/relink/**`, `plan/**` unedited.

### Delta / Risk

- Detection now runs in the new tree; import and restore keep today's guards.
- e2e: empty (no link), happy (`2 missing` → review, paint), interact (Check again, other folder + Relink, Remove); review scrolls inside the popover, no page scroll.
- Security: read-only folder picker, Files kept in memory, no new permission path.
