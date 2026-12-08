## Proposal

Roadmap: `docs/roadmap/P5/review-f1-publish-scope.md` (scope / Done when SoT).

### Scope out

- Writing hashes back to `published.json`; the open book's own unreadable photos.
- `projectSession.ts`, `cfRelay`/`cfApi`/provision, `gallery.ts`/`bookStore.ts` (other lanes).

### Delta / Risk

- A carried book keeps its last page (its catalog card may lose the cover); photo and viewer deletes wait for the next complete build.
- Security: the keep set only removes deletes; `removedFrom` is a plain title rendered as text.
