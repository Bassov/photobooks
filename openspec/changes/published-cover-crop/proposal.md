## Proposal

Task: published-cover-crop — Bug: a published book shows its cover photo uncropped and unturned (scope / Done when / Browser SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- The old editor's `SiteRoom` cover (`src/site/SiteSlide.tsx` `CoverFace`, `?ui` old tree) and the share image (`og:image`, the full photo file).
- The spine's wrapped slice of the photo (designs A, D): drawn as before.

### Delta / Risk

- The published data carries four numbers (`coverCrop`, `coverCropMove`'s output), not a cropped file; an older site has none and draws as before. No spec delta (book-core / site behaviour already says the cover follows the Cover screen; the brief keeps `openspec/specs/**` off).
- UI: e2e locks the happy path (Preview, shelf paint; book page's covers) and an older site (as placed).
