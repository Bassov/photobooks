## Proposal

Roadmap: `docs/roadmap/P5/switch-archive-page.md` (SoT; Designer Spec switch-1).

### Scope out

- The frozen kit, old-kit specs, `uikit/scripts/**`, `package.json` (SW2).
- SW3's address switch and `uikit/next/` rename.

### Delta / Risk

- e2e locks happy at 1440 / 900 / 390 / 320 (no page scroll at 1440 × 900), hover and focus by paint, new tab, Back.
- Security: doors open same-origin static pages, `rel="noopener"`; `window.opener` null is checked.
