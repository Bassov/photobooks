## Proposal

Roadmap: `docs/roadmap/P5/polka-start-session.md` (scope / Done when; source: `rd-prod-w1` spec §4).

### Scope out

- Any screen (`src/polka/**`, `uikit/**`, old `WelcomeScreen`); the old welcome shows its no-library view.
- `src/project/**` storage adapters (the FSA listing keeps mapping a vanished root to an empty list).

### Delta / Risk

- "Remembered" = `session.getLibraryLabel(id)` (IndexedDB `photobooks-session`, key `__libraryLabel`) is non-null; null → today's forget. Chromium (probed via OPFS): a deleted folder keeps `granted`, every read throws `NotFoundError`, so the session probes the root with `values().next()`.
- Copy names read `listBooks()`; a failed listing falls back to `(copy)`.
