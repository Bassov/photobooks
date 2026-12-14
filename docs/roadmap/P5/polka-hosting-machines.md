# polka-hosting-machines

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-hosting-machines
Status: done

## Scope

`[prep]` P45a of `rd-prod-w7` (spec §4 P45a, §2 R2), with its openspec proposal and a **Security Review
(credentials: the Cloudflare setup token and the R2 secret)**. Core only, no UI. Only `src/editor/hosting/**` (new)
is written; the old `HostingSection.tsx` / `HostingSetup.tsx` and their tests are not touched, and nothing imports
the new folder before P45b.

- [x] `keysMachine.ts`: `{ phase, summary, code?, message?, replacing }` over `loadHostingSummary`,
      `validateHostingForm` + `connectHosting`, `recheckHosting`, `forgetCredentials`; `replace` / `cancelReplace`.
- [x] `setupMachine.ts`: `{ step, checking, stop?, discovery?, first, zone, progress, running }`; `start(token)`
      keeps the Cloudflare client in its closure only; `change`, `setAddress`, `run`, `retry` (from the failed
      row), `cancel`.
- [x] `hostingWords.ts`: the old screens' sentences for product codes, word for word.
- [x] `hostingTestApi.ts`: hold a check, answer it with a code, hold the setup at a row, fail a row (test builds
      only).
- **Browser check:** none (no UI).

## Done when

- Unit: U1 each `CheckCode` → `failed` with that code; U2 a wrong shape never calls `connectHosting`; U3 a token
  given to `start` is in no state snapshot, thrown message or `console` call; U4 `retry` goes on from the failed
  row, done rows stay done; U5 `cancel` during row 3 runs nothing after; U6 `forget` → `none`, way = `origin`.
- U7: the old sections and their tests are unedited.
- `pnpm typecheck`, `pnpm deps`, `pnpm knip` green.
