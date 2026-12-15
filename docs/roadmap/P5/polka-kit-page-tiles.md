# polka-kit-page-tiles

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-page-tiles
Status: done

## Scope

`[prep]` KS5 of `rd-prod-w2-2` (§3.1–§3.3, §7 KS5 row; lane `kit-book`, after K6 #1181). Only
`uikit/src/book/LayoutsSheet/**` and its component tests. Off limits: `uikit/src/book/demo/**`,
`uikit/src/book/{Flatplan,FlatplanCell}/**`, `uikit/src/{design,masters,settings,shelf,ui,finish}/**`, every `src/**`,
`scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `uikit/scripts/qa.mjs`. D8, D9 apply.
KS2 and KS6 build on it (not in it).

- [x] `LayoutsSheet/sheet.ts`: optional `page` and `saveOff` on the `Sheet` interface.
- [x] `LayoutsSheet/words.ts`: §3.1's words (`chipsName(page)`, `noTemplates(page, none, photos)`: group
      `Photos on the page`, the four empty-state rows).
- [x] `LayoutsSheet.tsx` (§3.3) and `LayoutsSheet.css` (§3.2's seven `[data-page]` rules).
- **Browser check:** none (no caller passes the new props yet; the kit's layouts-sheet e2e passes unedited).

## Done when

- Component tests: `page` → `data-page` on the tiles and the own picture, group `Photos on the page`, the four
  empty-state rows of §3.1; `saveOff` on a pair and on a page → `aria-disabled="true"`, `onPress` not called; without
  both props the markup equals today's snapshot.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; every
  `e2e/kit-*.spec.ts` unedited; `kit-next-book-layouts-sheet` LS03–LS08 pass as they are; no baseline renewed.

## Done note

Delivered whole by K6 polka-kit-sheet-making (#1181, commit 6f927ee9), which folded KS5 in as the Spec's §10 allows
("the orchestrator may fold KS5 into K6 (four files, the same ones)"); its item lists the KS5 box. This item adds no
code: `LayoutsSheet.test.ts` on main already holds every component test above (12 pass), and the gates were re-run on
this branch.
