## Proposal

Task: publish-card-knows-the-upload — The Publish card says a book is online only after a real upload (scope / Done when / Browser: `.cache/agent/task.md`).

### Scope out

- Which books belong to the next site (`status: published`) stays as `site-export` has it.
- Export site keeps reporting Done when only its `library.json` status write fails (old-UI dialog, #1492 lane).
- No look change; the card's words are today's.

### Delta / Risk

- `library.json` book entries gain an optional `onlineAt` (hosting address); no schema version bump: an older build drops it on its next write, and the card then reads "goes to" until the next upload.
- Books published before this change read as not online until they are published again.
