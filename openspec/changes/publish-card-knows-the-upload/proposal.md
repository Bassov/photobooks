## Proposal

Task: publish-card-knows-the-upload — The Publish card says a book is online only after a real upload (SoT: `.cache/agent/task.md`).

### Scope out

- Which books belong to the next site stays as `site-export` has it.
- Export site's own Done on a refused status write (old-UI dialog, #1492).

### Delta / Risk

- Books published before this change read as not online until published again.
- Security: no new file, network or permission surface; the record is a hosting address string in `library.json`.
