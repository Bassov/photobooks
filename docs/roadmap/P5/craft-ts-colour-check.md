# craft-ts-colour-check

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item craft-ts-colour-check
Status: done

## Scope

Craft review step 6 (Owner 2026-12-13): the colour / token check also covers styles written as TypeScript strings, so raw colours in injected sheets, Tailwind arbitrary classes and inline styles stop slipping past it. Kind cfix: no visible change; `scripts/` and chrome style files in `src/editor/` only.

- [ ] `pnpm check:css-tokens` scans product `src/**/*.{ts,tsx}` (no tests or test helpers) for raw colours (hex, rgb/rgba/hsl/oklch) in string and template literals; comments and code are ignored
- [ ] Book / photo content and output paths are exempt by path, each with a one-line reason (`src/core/pdf/**`, `src/core/cover.ts`, `src/core/ops/frameLook.ts`, `src/render/**`, `src/site/book/**`, `src/site/export/**`, `src/site/renderSitePage.tsx`, `src/site/sampleSite.ts`, `src/derivatives/**` and any other content path found)
- [ ] Chrome hits with an existing token of the identical value move to that token; the rest go into a checked-in per-file baseline (file → count) the check enforces as a ceiling; no new tokens, no visible colour change
- [ ] Unit tests: a TS raw colour fails, a token passes, an exempt path passes, a file over its baseline fails, comments are ignored
- **Browser check:** N/A (no visible change); every replaced literal uses a token with the identical computed value
- **Done when:** `pnpm check:css-tokens` is green and turns red on an injected `'#123456'` in a chrome TS file (output in the PR body); the PR body lists before/after chrome raw-colour counts, the exempt list with reasons, the baseline and each replacement token; `pnpm test:e2e:changed:quiet` green
