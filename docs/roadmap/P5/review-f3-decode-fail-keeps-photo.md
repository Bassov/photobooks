# review-f3-decode-fail-keeps-photo

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item review-f3-decode-fail-keeps-photo
Status: done

## Scope

Outside code review, finding 3 (verified narrowing): the first decode of a newly imported photo that fails for any reason goes to `discardFailedImport`, which marks the file `decodeFailed` in the folder manifest (blacklisted until its size or date changes), dispatches `removeManyFromGallery` (unplaces it in every frame) and so wipes undo (`EMPTY_HISTORY` on a non-undoable op that changed spreads). A drive or network-share hiccup, or a file changed during the read, is treated like a corrupt file. Fix: the decode worker tells a read failure (the file body could not be read) from bad data; a read failure or a worker crash is retryable (photo stays in the gallery and its frames, retry when it next decodes or on the next open, never blacklisted); bad data keeps today's behaviour for unplaced photos but follows the rescan's "keep placed" rule for placed ones (no unplacing, undo kept).

- [ ] Test: a placed, not-yet-decoded new photo whose first decode fails with a read error stays in the gallery and in its frame, undo history is kept, and it is not marked decode-failed in the manifest (not blacklisted on the next open); fails on main, passes after.
- [ ] Test: a bad-data (corrupt) file is still kept out of the filmstrip, but if it was placed, the frame keeps it and undo is not wiped.
- [ ] PR body lists every caller of discardFailedImport / decode-failed handling as fixed or left out with a reason.
- **Browser check:** none (decode-error classification in the worker/pool/import path; integration tests with a stubbed worker; no UI change).
