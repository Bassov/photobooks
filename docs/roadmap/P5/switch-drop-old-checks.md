# switch-drop-old-checks

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item switch-drop-old-checks
Status: done

Item SW2 of the redesign program's stage `switch` (Designer Spec `switch` §3 SW2, addendum `switch-1` §6;
decisions D2, D3). The old kit is frozen as an archive (SW1), so the checks that only pinned the old kit go.
No address changes (SW3).

## Scope

- [ ] Keep the 52 old-kit `e2e/kit-*.spec.ts` and `e2e/fixtures/kitFolderPicker.ts` (Owner Q-40 option 1,
      2026-12-09: old tests are not deleted; SW3 re-points their `goto`s to `/uikit/archive/`).
- [ ] Delete `uikit/scripts/{qa,smoke,shots,demo-baseline,demo-capture,demo-diff,guide-shots,chrome}.mjs`
      and `demo-contact.py` (`build.mjs`, `file-protocol.ts` stay); drop the `uikit/package.json` scripts
      `shots`, `qa`, `qa:quick`, `demo:baseline`, `demo:diff`, `guide:shots` and root `uikit:qa:quick`.
- [ ] `.github/workflows/uikit.yml`: the Chromium install and `qa:quick` steps go; typecheck and build stay.
      `AGENTS.md`: `kit typecheck / build / solo /uikit/`.
- [ ] Every other reference to the deleted files fixed, or listed in the PR body with a reason.
- **Browser check:** none (checks and tooling only; no page changes).

## Done when

- `ls e2e | grep -c '^kit-'` = 263 (264 if `kit-next-archive` merged first).
- `grep -rn "qa:quick\|demo-capture" package.json uikit/package.json .github` = 0.
- The PR body lists the old-kit `goto`s left in e2e (count + files) for SW3.
- `pnpm format:check`, `pnpm lint`, `pnpm uikit:build` and the kit typecheck pass; `pnpm-lock.yaml` unchanged.
