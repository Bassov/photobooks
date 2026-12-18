# polka-master-guides

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-master-guides
Status: done

## Scope

P33c of Designer Spec `rd-prod-w4` §8 (Musts I5, I7 and the guide part of I9), lane `master-items`, after P33a
(#1336) and w3's P24b. UI ref: kit `master-items` (the guide scenarios). D8: no interface size, no 125/150 % checks.
D9: book-page fonts Inter, Lora; never raise missing Cyrillic.

- [ ] `masters/items/useGuideItem.ts` (+ test): a master's guide on the spread (the engine's `viewGuides`, layer
      `parent`); a right click on its strip opens the guide menu (kit `ItemMenu` `master` rows); Override →
      `overrideParentGuide`, status `This guide is the spread’s own now. Master A no longer changes it`; Hide →
      `hideParentItem`, toast `Guide hidden on pages 7–8` with `Undo`; Ctrl / ⌘ Shift press on its strip overrides
      at once and hands the copy to wave 3's guide drag (past 3 px it moves).
- [ ] `masters/items/GuideItems.tsx` (+ test), mounted in `design/slots/MasterItems.tsx`: the guide menu at the
      pointer (P33a's `ItemMenuAt`, made to take its rows' action).
- [ ] A plain drag on a master's guide stays `Guide locked` (w3's `useGuides`); the copy let go on its ruler hides
      the master's guide (w3's `removeOp`); a hidden guide neither draws nor catches (the engine leaves it out).
- [ ] `e2e/polka-master-guides.spec.ts`: I5 (locked press, menu Override / Hide with Undo, Ctrl / ⌘ Shift drag,
      copy on its ruler hides, hidden guide neither draws (paint) nor catches), I7 (master change keeps a copied
      guide as the spread's own), I9 guide part (a master guide's copy moves one undo step).

**Done when:** `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, lint, unit tests green,
stryker ≥85 on own files; the e2e spec passes; `pnpm test:e2e:changed:quiet` green; the PR body lists each Must with
its test.

**Hard nos:** only the Scope files; nothing of PR #1337's lane, `uikit/**`, `masters/items/changes.ts`,
`design/menu/**`, `design/panel/**`.

- **Browser check:** `?ui=polka&testLibrary`, a spread whose master has a guide, `Design`: drag the master's guide →
  `Guide locked`; right click it → `Override on this spread` → it moves; Ctrl Shift drag another → it moves at once.
