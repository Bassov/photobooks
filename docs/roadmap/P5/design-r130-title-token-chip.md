# design-r130-title-token-chip

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r130-title-token-chip
Status: done

## Scope

Designer parity rd-prod-w3 p10 NOT PASS (M349, Round 130, follows #1405): a text frame whose words hold the old editor's `{title}` showed the raw token in the Polka text field (`Sea {title}`) since #1405 dropped `title` from the field's part pattern.

- [ ] **M349** `{title}` and `{bookTitle}` both show as the kit's `Title` chip (no braces); each chip writes back its own token through typing around it, cut and paste, the stay's browser undo and book Undo/Redo, so the page goes on printing what `{title}` printed (the named photo's title). `Insert` → `Title` still writes `{bookTitle}`.
- Files: `src/polka/editor/design/text/` — `textModel.ts` (part pattern, `titleTags` / `titlesAfter` / `putInput`, `partValues`), `TextPanel.tsx`, `TypingField.tsx`, `usePicks.ts` (+ unit tests); one check in `e2e/polka-design-text-panel.spec.ts`.
- **Browser check:** Design mode, a text frame saved as `Sea {title}` anchored to a named photo: the field shows `Sea` + chip `Title`; type `!` after the chip → saved `Sea {title}!`, the page prints `Sea <photo title>!`.
- **Done when:** unit: both tokens parse to a `Title` chip and serialise back to their own token through insert-around, cut/paste and Undo/Redo; Insert `Title` still writes `{bookTitle}` (existing test unchanged); the e2e above green; typecheck, lint, knip, unit, `pnpm test:e2e:changed:quiet` green.
- **Hard nos:** no edits under `uikit/**`, `src/core/text/resolveText.ts`, `scripts/**`, `.github/**`, `quality/**`, `.claude/**`; PR #1406's files (`src/polka/plan/**`, `src/polka/editor/design/{draw,guides,turn}/**`, `e2e/polka-master-texts.spec.ts`, …).
- **UI kit:** `uikit/src/design/Inspector/TextSection.tsx` `PartsField` chips (kit is right; unchanged).
