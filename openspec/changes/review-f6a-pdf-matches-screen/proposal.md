## Proposal

Roadmap: `docs/roadmap/P5/review-f6a-pdf-matches-screen.md` (scope / Done when / Browser SoT).

### Scope out

- Site captions (finding 6, other half): lane review-f6b.
- HEIC: does not decode in the editor either; stays skipped.
- Cover front photo Adjust: the cover has no Adjust control; only its format path (WebP) changes.

### Delta / Risk

- Adjusted / WebP photos become sRGB JPEG q 0.95 in the PDF worker; wide-gamut ICC is lost on those frames.
