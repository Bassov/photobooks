# switch-drop-old-checks

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item switch-drop-old-checks
Status: done

Item SW2 of the redesign program's stage `switch` (Designer Spec `switch` §3 SW2, addendum `switch-1` §6;
decisions D2, D3). The old kit is frozen as an archive (SW1), so the checks that only pinned the old kit go.
No address changes (SW3).

## Scope

- [ ] Delete the 52 `e2e/kit-*.spec.ts` that are not `kit-next-*`, `kit-warm-chrome` or `kit-archive`;
      delete `e2e/fixtures/kitFolderPicker.ts` (`e2e/fixtures/switchGeometry.ts` stays); drop their names
      from `e2e/flaky.json` if listed.
- [ ] Delete `uikit/scripts/{qa,smoke,shots,demo-baseline,demo-capture,demo-diff,guide-shots,chrome}.mjs`
      and `demo-contact.py` (`build.mjs`, `file-protocol.ts` stay); drop the `uikit/package.json` scripts
      `shots`, `qa`, `qa:quick`, `demo:baseline`, `demo:diff`, `guide:shots` and root `uikit:qa:quick`.
- [ ] `.github/workflows/uikit.yml`: the Chromium install and `qa:quick` steps go; typecheck and build stay.
      `AGENTS.md`: `kit typecheck / build / solo /uikit/`.
- [ ] Every other reference to the deleted files fixed, or listed in the PR body with a reason.
- **Browser check:** none (checks and tooling only; no page changes).

## Done when

- `ls e2e | grep -c '^kit-'` = 211 (212 if `kit-next-archive` merged first).
- `grep -rl kitFolderPicker e2e` = 0; `grep -rn "qa:quick\|demo-capture" package.json uikit/package.json .github` = 0.
- Old-kit `goto`s left in e2e: 9, in the 7 files of Spec SW3.4.
- `pnpm format:check`, `pnpm lint`, `pnpm uikit:build` and the kit typecheck pass; `pnpm-lock.yaml` unchanged.
