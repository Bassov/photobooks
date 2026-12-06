## Proposal

Roadmap: `docs/roadmap/P5/rd-settings-keys.md` (scope / Done when / Browser SoT). UI ref: Designer spec `rd-settings` §6 T6.

### Scope out

- Connected page (T7); steps and the swap links (T8, T9).
- `finish/**` (import only), `pages/rd-settings.ts`, `ui/**`, `uikit/src/**`, `src/**`.

### Delta / Risk

- Kit only (`uikit/next/src/settings/`). No page-level H/V scroll; scrolling only inside `.pk-set-scroll`.
- Security: the secret is an uncontrolled password field read on `Connect`, never in state, gone with the form once connected; nothing is sent; the out link has `rel="noreferrer"`.
