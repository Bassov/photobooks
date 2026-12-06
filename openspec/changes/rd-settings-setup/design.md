## Decisions

1. `SetupSteps` / `SetupStep` and `AddressField` are new components under `settings/`, ported rule by rule from Studio `.k-ssteps`, `.k-sstep*`, `.k-addr`, `.k-hints` (numbers unchanged); `OutCommand` (a 28 command that leaves, `outBtn`) joins `OutLink`. `FailBlock`, `Select`, `TextField`, `Button`, `Link` are imported read-only.
2. `demo/hosting.ts` keeps one machine: `HostState` gains `step` (1 | 2) and `stop` (`refused | r2off | nozone`); `checkSetup()` (Continue, a stop's Check again) and `changeAccount()`. A stop stays while its Check again runs; a scenario named for a failure fails once (the next check is right); `window.pkSetupAnswer` lets e2e ask for a stop.
3. The setup token is an uncontrolled password field read on `Continue`; only whether its shape is right reaches state. It fills from the scenario only before the first step of the machine, so `Change` opens step 1 empty; step 2's address lives in `SetupWay` and stays.
4. Focus: step 2 opening → first part; a stop → its first command; refused → `Continue`; Change → the token. Shapes: token ≥ 40 of `A–Z a–z 0–9 _ -`; first part `a–z 0–9 -` or empty, checked on leave, re-checked on change while wrong.
5. Commands in a step use their own row (`pk-set-step-cmds`, Studio `.k-cmds`: left-aligned, link 6 further) — not `pk-set-cmds`, whose last command goes right.

## Touch-set & Test Plan

| Path                                                                             | Why                                  |
| -------------------------------------------------------------------------------- | ------------------------------------ |
| `uikit/next/src/settings/SetupSteps/SetupSteps.tsx`                              | new                                  |
| `uikit/next/src/settings/SetupSteps/SetupSteps.css`                              | new                                  |
| `uikit/next/src/settings/AddressField/AddressField.tsx`                          | new                                  |
| `uikit/next/src/settings/AddressField/AddressField.css`                          | new                                  |
| `uikit/next/src/settings/OutLink/OutLink.tsx`                                    | `OutCommand`                         |
| `uikit/next/src/settings/OutLink/OutLink.css`                                    | `OutCommand`                         |
| `uikit/next/src/settings/demo/hosting.ts`                                        | setup way                            |
| `uikit/next/src/settings/demo/SetupWay.tsx`                                      | new column                           |
| `uikit/next/src/settings/demo/HostingSection.tsx`                                | steps branch, focus ids              |
| `uikit/next/src/settings/scenarios/settings-hosting-setup/01-not-connected.tsx`  | HS01                                 |
| `uikit/next/src/settings/scenarios/settings-hosting-setup/02-checking-token.tsx` | HS02                                 |
| `uikit/next/src/settings/scenarios/settings-hosting-setup/03-wrong-token.tsx`    | HS03                                 |
| `uikit/next/src/settings/scenarios/settings-hosting-setup/04-token-refused.tsx`  | HS04                                 |
| `uikit/next/src/settings/scenarios/settings-hosting-setup/05-r2-off.tsx`         | HS05                                 |
| `uikit/next/src/settings/scenarios/settings-hosting-setup/06-choose-address.tsx` | HS06                                 |
| `uikit/next/src/settings/scenarios/settings-hosting-setup/07-wrong-address.tsx`  | HS07                                 |
| `uikit/next/src/settings/scenarios/settings-hosting-setup/08-no-domain.tsx`      | HS08                                 |
| `e2e/kit-next-settings-setup.spec.ts`                                            | new: HS01–HS08                       |
| `e2e/kit-next-settings-page.spec.ts`                                             | the page is built                    |
| `e2e/kit-next-pages.spec.ts`                                                     | not-built stand-in → `missing-files` |

- Tests: e2e only (kit demo, no unit surface): boxes ±0.5 px from `measure.json`, colours exact, paint by `elementFromPoint`, `page.clock` for the checks. `pnpm uikit:build && pnpm uikit:qa:quick`.
