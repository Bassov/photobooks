# review-f1-publish-scope

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item review-f1-publish-scope
Status: done

## Scope

Outside code review, finding 1 (verifier narrowing): after a reload, publishing book B cannot read the photos of another published book A (A's folder is not registered, its published revision has no content hashes), so the build leaves A's photos out and the upload plan deletes A's image objects from the bucket; A's page goes up with empty frames. Publishing one book must never remove another published book's photos from the live site; the done line names the book.

- [x] A test publishes book A, then book B with A's photos unreadable; A's photos are all in the upload plan's keep set (0 deletions of A's keys) and A's page is not overwritten. Fails on main, passes after.
- [x] The unit test that pins the drop as intended (`exportSiteRun.test.ts` "leaves out a photo whose source cannot be read for hashing") pins the new behaviour, with the reason in the PR.
- [x] Done line: "N removed" names the book; a test checks the text.
- **Browser check:** N/A (reload + unreadable other-book folder has no deterministic e2e; worker-level integration test with the fake R2 bucket).
