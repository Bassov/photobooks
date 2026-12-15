# polka-kit-site-noscript

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-site-noscript
Status: done

## Scope

KH5 of `rd-prod-w8-1` (addendum to `rd-prod-w8` §3 lane `kit-shelf`): the kit's site writes its no-script page as
one string (§2.1–§2.5), and the kit's `No script` scenario (SH19) mounts it. Only the `uikit/src/shelf/**` files
below, `e2e/kit-next-shelf-phone.spec.ts` and its baseline. Off limits: `src/**`, `scripts/check-polka-tree.mjs`,
`src/polka/kit*.ts`, `.dependency-cruiser.cjs`, `knip.json`, `uikit/scripts/qa.mjs`, `uikit/src/ui/**`,
`uikit/src/{masters,settings,design,finish}/**`, `uikit/src/shelf/pages`, `uikit/src/pages/rd-shelf.ts` (KH6/KH7).

- [x] `site/page.ts`: `noScriptMarkup(owner, { makeHref, books?, book? })` (§2.5), `NO_SCRIPT_BOOK`, `NO_BOOKS`
      (moved from `shelf.ts`), `labelFacts(book)`; one escape for text and every `href`; no DOM call. The header's
      `.ps-who` and the footer come from the helpers `pageMarkup` uses; `pageMarkup` loses its `hold` case.
- [x] `site/noscript.css` (new, §2.2), imported by `shelf.ts`.
- [x] `site/shelf.ts`: `hold: "noscript"` → the host gets `is-doc` and `--ps-doc-h` (the box's height, again on
      resize) and holds `noScriptMarkup` (a `start.link` book → that book's address); every block `href` is `#` and a
      press on it is prevented; `destroy` takes class, property and content away. `NO_BOOKS` re-exported; the label's
      facts from `labelFacts`.
- [x] `site/shelf.css`: `.ps-nojs` out, `.ps-empty` at 18 under 720. `site/site.css`: `.pk-site.is-doc` (§2.1).
- [x] `scenarios/personal-site/19-noscript.tsx`: comment only.
- **Browser check:** SH19 at 1440 × 900 (header, line, list, row 1, ticks, title 1 and its year, footer, §2.4);
  SH18 at 390 × 844 (`.ps-empty` at 18).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green (`ps-ns-…`,
  `is-doc`, `is-long` pass T1, T2).
- `site/page.test.ts`: the three forms, H8's cases, `labelFacts` equal to today's label for the eight.
- `e2e/kit-next-shelf-phone.spec.ts`: SH19 rewritten per §5 with §2.4's 1440 column; SH18 at 390 × 844 `.ps-empty`
  at 18. Every other `kit-next-shelf-*` spec unedited and green.
- `pnpm uikit:build` and `pnpm uikit:qa:quick` (or its successor) green.

## Perf

- Kit only; the no-script page is a static string with no scene. No budget moves.

## Done

- 2026-12-15: SH19 at 1440 × 900 matches §2.4 within 0.5 px (header 71.1, name 28/26, line 28/49.4, the line,
  list 640 × 288, rows 1 and 8, ticks 14 and 18, Ruby and its year, footer); SH18 at 390 × 844 `.ps-empty` at 18.
  H8: the footer's logo (`brand.ts` writes `style`) is written in the no-script string with SVG attributes
  (`height="15"`, `fill`); the scripted page keeps its bytes. `page.ts` names the `Book` fields it reads (a type
  import of `engine.ts` pulled `cover/tone.ts` into the closed door, T6). No `No script` pixel baseline existed.
  `uikit:qa:quick` is gone (#1073): CI `uikit` is `uikit:typecheck` + `uikit:build`, both green.
