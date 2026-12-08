## Proposal

Roadmap: `docs/roadmap/P5/review-f7-unsaved-edits.md` (scope / Done when / Browser).

### Scope out

- Save-failure reporting (finding 4).
- Library-less session books.
- Publish unload guard (lane review-f1).

### Delta / Risk

- Leaving keeps a sync `localStorage` copy per book; the next open saves it. Risk: a stale copy could replay older edits if the folder was edited elsewhere.
- Security: same-origin copy of the user's own book JSON; no new origin, permission or network path.
