## Proposal

Roadmap: `docs/roadmap/P5/polka-site-mount.md`. Designer Spec rd-prod-w8 §4, §5 P46c.

### Scope out

- Opening a book (P48a), address (P48b), head (P47b), exports (P49b).
- Kit edits: missing seams go in the PR body.
- `knip.json` (#1242): a needed entry goes in the PR body.

### Delta / Risk

- UI: no page-level scroll; `.pk-site` is the window's box and the shelf scrolls nowhere.
- Security: `#site-data` parsed as `site.html` does; the sample stays behind its guard.
