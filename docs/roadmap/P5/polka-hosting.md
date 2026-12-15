# polka-hosting

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-hosting
Status: done

## Scope

P45b of `rd-prod-w7` (spec §7 P45b: the kit/product table HK01–HK12, "The secret and the token"; §9 lane table;
§10, §11). Lane `hosting`, after P43a, KS4, P45a (`src/editor/hosting/keysMachine.ts`). UI ref
`uikit#/feature/settings-hosting`. Security Review: credentials. D8 override: no interface size. Lane widened
(RESUME 1): `src/polka/kitSettings.ts` (+ test) and `SETTINGS_MODULES` of `scripts/check-polka-tree.mjs` open
`settings/hosting`, `settings/HelpCard/HelpCard`, `settings/KeptKey/KeptKey`.

- [ ] `src/polka/settings/sections/Hosting.tsx` replaces the `null` stand-in (the section is listed);
      `settings/hostingModel.ts` (machine state and product rules → `KeysWayView`, `KeptKey`, `HelpCard` props;
      kit field names ↔ `HostingInput`); `settings/useKeys.ts` (one keys machine per tab, `load()` on mount).
- [ ] HK01–HK04 the keys way: five fields, `How to get the keys` with `corsOf(location.origin)`, shapes on leave
      (kit `FORMAT`, else `hostingWords` `FORM_WORDS`), `Connect` on five right shapes, `Checking…` read-only.
- [ ] HK05–HK07 a failed check: kit `why(<bucket typed>)` block, outlines by code, step 3 marked for `cors`;
      `other`: the product's sentence, nothing outlined.
- [ ] HK08–HK12 the kept key: summary rows, `Checked <hostingCheckedWhen>`, fresh setup note; `Check again`,
      `Replace key…` / `Cancel`, `Forget key…` question → `forget()` → the keys way (the setup way waits P45c).
- [ ] Secret: an uncontrolled input read once at `Connect`; never in React state, a store, storage, the URL, an
      `aria-` text or a `title` (unit + e2e pin).
- [ ] e2e `e2e/polka-hosting.spec.ts`: HK01–HK12 against `/uikit/#/full/settings-hosting?scenario=<name>&still=1`
      (rects and type within 0.5 px); paint checks for HK03's sentence, HK05–HK07 outlines, HK08's summary.
- **Browser check:** `?ui=polka`, `__polkaSettings.open('Hosting', 'books')`: the five fields and the help card;
  five right values → `Connect` on; a held check answered `key` outlines the two key fields.

## Done when

- HK01–HK12 pinned in `e2e/polka-hosting.spec.ts` and green; `pnpm typecheck`, `pnpm deps`, `pnpm knip`,
  `pnpm check:polka-tree` green; the PR body lists each Must and the Security Review result.
