# polka-site-swap

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-site-swap
Status: done

## Scope

- [x] rd-prod-w8 §8 P49b: `site.html` loads `src/shelf/main.ts`; `shelf.html` and its entry go; every export and publish writes the shelf viewer (R5) with `src/site/export/**`, `src/publish/**`, `src/editor/{export,publish}/**` unedited (R4). Musts X1–X6 in `e2e/polka-site-output.spec.ts` (+ `csp-connect` unedited).
- **Browser check:** an exported site, served: the shelf; Enter opens the book, → turns, `+` zooms.

## Done

`site.html` mounts the shelf bundle; X1–X5 in `e2e/polka-site-output.spec.ts`, X6 `csp-connect` green unedited. Old viewer specs left for P49c.
