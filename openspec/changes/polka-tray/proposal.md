## Proposal

Roadmap: `docs/roadmap/P5/polka-tray.md` (scope / Done when / Browser SoT); Spec `rd-prod-w2` §8 P10.

### Scope out

- Removing photos, the folder-access notice, the missing-files review, dropping a carried photo (later tray items).
- Old `filmstrip` / `placed-badge` specs stay unedited; no saved interface size (D8).

### Delta / Risk

- Kit `Tray`: type-only fixes, no DOM change; the host keeps the tile height.
- e2e: empty (Unplaced, all placed), happy (12-photo folder painted), interact (sort, tick → spread, resize).
  No page-level H/V scroll; scrolling only inside `.pk-tray-strip`.
- Security: the folder pick reuses today's File System Access path; no new permission, blob or worker surface.
