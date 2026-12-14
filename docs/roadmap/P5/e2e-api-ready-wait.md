# e2e-api-ready-wait

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item e2e-api-ready-wait
Status: done

## Scope

Source: main `integration` red at 0e1862e (#1125), run 49207029813, shard 5/16: `e2e/hosting-setup.spec.ts:94` and `:197` time out on `go-library`. Since #1125 the old tree mounts one dynamic import later and installs `window.__photobooksProject` in a mount effect, so a visible `welcome-screen` no longer proves the test API exists and `window.__photobooksProject?.startSessionEditor()` can be a silent no-op.

- [ ] `e2e/fixtures/projectApi.ts`: `waitForProjectApi(page, method)` waits until `window.__photobooksProject[method]` is a function; `startSessionEditor(page)` waits, then calls it and throws when the API is missing.
- [ ] Every e2e caller of `window.__photobooksProject?.<method>(…)` that is not inside a retried predicate (`waitForFunction` / `expect.poll`) or after an explicit API wait goes through the helper or waits for the method first and throws when the API is missing. `openSessionEditor` and `openLibraryBook` wait for the API before their `page.evaluate`.
- [ ] Test-only: no `src/**` edit; `e2e/polka-*.spec.ts` left to its lane.
- **Done when:** `e2e/hosting-setup.spec.ts` green on chromium with `--repeat-each=3`; `git grep -n "__photobooksProject?\." -- e2e` lists only retried predicates, sites after an explicit API wait, or `e2e/polka-*` (listed in the PR body); the touched specs pass when run targeted.
- **Browser check:** none (test-only change).
