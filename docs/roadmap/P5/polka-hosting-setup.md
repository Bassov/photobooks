# polka-hosting-setup

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-hosting-setup
Status: done

## Scope

P45c of `rd-prod-w7` (spec §7 P45c: the kit/product table HS01–HS12, Musts H7–H15, "The secret and the token",
the leaving/reloading paragraph; §9 lane table; §10, §11). Lane `hosting`, after P45b `polka-hosting` (#1252),
P45a (`src/editor/hosting/setupMachine.ts`), P43a, KS4. UI ref `uikit#/feature/settings-hosting-setup`.
Security Review: credentials. D8 override: no interface size (H16 dropped). Door: `src/polka/kitSettings.ts`
(+ test) and only the `SETTINGS_MODULES` hunk of `scripts/check-polka-tree.mjs` open the setup way's kit parts.

- [ ] `src/polka/settings/setupModel.ts` (setup machine state and product rules → `SetupWayView` props:
      `setupTemplateUrl()`, `setupTokenState`, `tidySubdomain`, `bucketNameFor`, `addressView`, `setupRowTexts`,
      `hostingWords.ts` reasons), `settings/useSetup.ts` (one setup machine per tab, outside the screen),
      `settings/SetupHost.tsx`.
- [ ] `sections/Hosting.tsx`: the swap links between the keys way and the setup way; the setup way opens first
      with no key (today's rule: by the key's `origin` after a forget).
- [ ] HS01–HS08 steps 1–2: template link in a new tab, `Continue` by `setupTokenState`, `Checking…`, the token
      shape sentence on leave, `discover`'s failures (refused, R2 off, other), the account step, subdomain error,
      no domain.
- [ ] HS09–HS12 step 3: six rows, `Now:` row, `Cancel`; `Failed:` row with the `hostingWords` reason and
      `Try again` from the failed row; done → the kept key with `Set up <when>`, the `isNew` and `Polka setup` notes.
- [ ] Token: an uncontrolled input read once at `Continue` and emptied in the same frame, right or wrong;
      `Change` opens an empty field; never in React state, a store, storage, the URL, an `aria-` text, a `title`
      or a `value` attribute (unit + e2e pin).
- [ ] H13: the setup goes on when Settings is left; coming back shows its row.
- [ ] e2e `e2e/polka-hosting-setup.spec.ts`: HS01–HS12 against `/uikit/#/full/settings-hosting-setup?scenario=<name>&still=1`
      (rects and type within 0.5 px), fake Cloudflare of the publish tests; paint checks for HS03's sentence,
      HS09's `Now:` row, HS10's `Failed:` row.
- **Browser check:** `?ui=polka`, open Settings › Hosting with no key: the setup way's step 1; a token of the
  right shape → `Continue` on; press it → the field is empty and `Checking…` shows.

## Done when

- HS01–HS12 (Musts H7–H15) pinned in `e2e/polka-hosting-setup.spec.ts` and green; `csp-connect` passes unedited;
  `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; the PR body lists each Must and the
  Security Review result.
