## Proposal

Roadmap: `docs/roadmap/P5/polka-settings.md` (SoT). UI ref `uikit#/feature/site-settings`.

### Scope out

- Site, Print shops, Hosting (stand-ins `null`); the "…" rows and `?settings=` (P43c); L8 (D8).
- LS03 in e2e (no seam outside the session lane): unit test only.

### Delta / Risk

- e2e: happy, empty/pending, interact; scrolls only in `.pk-set-scroll`, no page-level sideways scroll at
  1024 / 900 / 480.
- Two type-only kit lines (`SectionList`, `SettingsPage`) so the app's strict tsc takes the door.
