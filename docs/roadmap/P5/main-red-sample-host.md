# main-red-sample-host

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item main-red-sample-host
Status: done

Main red at 3efa459 (run 49225244485, Unit and property tests): `src/polka/kitSample.test.ts`
"keeps the host in the kit" found `src/polka/start/prints.ts`, which hard-coded the kit's sample host.
Semantic conflict of #1133 (the rule) and #1130 (the literal).

## Scope

- [ ] `src/polka/start/prints.ts` takes each print's address from the door `src/polka/kitSample.ts`
      (`photoSrc(id, 640)`), not a literal; same addresses, its test kept (now against `BASE`).
- [ ] Every file of `src/` and `public/` grepped for the host and `4a13e4286770`: only `prints.ts` named it;
      `public/_headers` keeps the origin in CSP `connect-src` (allowed: the test bans the full `BASE` there).
- **Browser check:** none (no UI change; the First run's prints keep the same `src`).

## Done when

- `pnpm vitest run src/polka/kitSample.test.ts src/polka/start` green; `pnpm typecheck`, `pnpm deps`,
  `pnpm knip` green; the PR names run 49225244485 as the red it fixes.
