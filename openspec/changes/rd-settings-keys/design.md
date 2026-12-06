## Decisions

1. The machine lives in `useHosting` (`demo/hosting.ts`), called by `SettingsDemo`, so the key's state survives a section switch; form values live in the section.
2. The secret: an uncontrolled password field, read from the page on `Connect`; only a right/wrong boolean reaches state. A failed check leaves it in the field with `Connect` on (`14d` draws the dots; focus may go to `Connect`); once connected the field unmounts.
3. `window.pkHostingAnswer`: a kit-only hook read once by the kit check, no effect on `src/**`; e2e tries the three reasons no scenario opens on.
4. `CopyBlock`: `Copy` and `Copied` share one grid cell, so nothing shifts.
5. Tokens and primitives of `docs/design.md` only; skill `ui-review` before push.

## Touch-set & Test Plan

| Path                                                                  | Why                                           |
| --------------------------------------------------------------------- | --------------------------------------------- |
| `uikit/next/src/settings/demo/hosting.ts`                             | machine, shapes, reasons, words               |
| `uikit/next/src/settings/demo/HostingSection.tsx`                     | the section and its card                      |
| `uikit/next/src/settings/KeyForm/KeyForm.tsx`                         | five rows                                     |
| `uikit/next/src/settings/KeyForm/KeyForm.css`                         | code / secret face, fail spacing              |
| `uikit/next/src/settings/FormFoot/FormFoot.tsx`                       | foot                                          |
| `uikit/next/src/settings/FormFoot/FormFoot.css`                       | foot                                          |
| `uikit/next/src/settings/OutLink/OutLink.tsx`                         | link that leaves                              |
| `uikit/next/src/settings/OutLink/OutLink.css`                         | arrow                                         |
| `uikit/next/src/settings/HelpCard/HelpCard.tsx`                       | the card                                      |
| `uikit/next/src/settings/HelpCard/HelpCard.css`                       | the card                                      |
| `uikit/next/src/settings/CopyBlock/CopyBlock.tsx`                     | block to copy                                 |
| `uikit/next/src/settings/CopyBlock/CopyBlock.css`                     | block to copy                                 |
| `uikit/next/src/settings/demo/SettingsDemo.tsx`                       | mounts Hosting                                |
| `uikit/next/src/settings/demo/state.ts`                               | `hosting` start                               |
| `uikit/next/src/settings/scenarios/settings-hosting/01-keys.tsx`      | HK01                                          |
| `uikit/next/src/settings/scenarios/settings-hosting/02-right.tsx`     | HK02                                          |
| `uikit/next/src/settings/scenarios/settings-hosting/03-wrong.tsx`     | HK03                                          |
| `uikit/next/src/settings/scenarios/settings-hosting/04-checking.tsx`  | HK04                                          |
| `uikit/next/src/settings/scenarios/settings-hosting/05-failed.tsx`    | HK05                                          |
| `uikit/next/src/settings/scenarios/settings-hosting/06-cors.tsx`      | HK06                                          |
| `uikit/next/src/settings/scenarios/settings-hosting/07-no-bucket.tsx` | HK07                                          |
| `e2e/kit-next-pages.spec.ts`                                          | not-built stand-in → `settings-hosting-setup` |
| `e2e/kit-next-settings-page.spec.ts`                                  | Hosting key built                             |
| `e2e/kit-next-settings-keys.spec.ts`                                  | checks                                        |

- Reuse: `TextField`, `Button`, `Spinner`, `Link`, `Icon out`, `SettingsCard`, `settingsRow`, `FailBlock`, `.pk-set-said`.
- Tests: e2e only (the kit has no unit tests): HK01 empty, HK02 happy (`Connect` on → busy → no secret in the DOM), HK03 messages, HK04 busy and read only, HK05–HK07 plus three hooked reasons for outlines, the card and block geometry, `Copied` under `page.clock`, paint once, the 900 window.
