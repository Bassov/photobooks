## Decisions

1. One `createKeysMachine()` per tab, module-level in `useKeys.ts` (`useSyncExternalStore`, `load()` on mount): a
   check that ends after Settings closed still lands.
2. `hostingModel.ts` is pure: it maps kit `KeyField` ↔ `HostingField` and the product's rules (`hostingForm`,
   `hostingWords`, `HostingSummary`) to the kit parts' props; the kit's words where it has them.
3. Security: the secret is read from its input by id at the press only and passed to `connect`; React state holds
   only whether its shape is right. The form unmounts on success or leave, emptying the input; a failed check
   keeps it.
4. The help card is portalled into the page's `.pk-set` grid as `.pk-set-card` (the `ShopCardHost` way);
   `SettingsScreen` stays P43a's.
5. Focus as the kit: failed → first outlined field or `Connect`; connected → `Check again`; failed re-check →
   `Replace key…`; Replace → `Access key ID`.
6. Look: the kit's parts, `.pk-set-*` classes and kit tokens unchanged; no new token in `docs/design.md`.
7. Kit fix (RESUME 2, lane widened to `uikit/src/settings/KeyForm/**`): React Aria's `TextField` keeps its value in
   state and React mirrors a controlled value into the `value` attribute, so `KeyForm`'s secret row renders a
   native uncontrolled `<input>` inside React Aria's field (label, hint, message, wrong, read only from its
   `InputContext` minus `value`/`onChange`); a scenario's starting secret is set on the element. `ui/TextField`
   unchanged.

## Touch-set & Test Plan

- Files: `src/polka/settings/sections/Hosting.tsx`, `hostingModel.ts`, `useKeys.ts` (+ tests),
  `sections.test.ts`, `SettingsScreen.test.tsx` (Hosting listed), `src/polka/kitSettings.ts` (+ test),
  `scripts/check-polka-tree.mjs` (`SETTINGS_MODULES` only; no other gate config), `e2e/polka-hosting.spec.ts`,
  list pins in `e2e/polka-settings.spec.ts`, `e2e/polka-print-shops.spec.ts`,
  `uikit/src/settings/KeyForm/KeyForm.tsx`.
- Tests: unit for the mappings and the secret (never in state, aria, title, storage); e2e HK01–HK12 parity with
  the kit page (empty, wrong shapes, checking, failures, kept, replace, forget), paint checks HK03, HK05–HK07,
  HK08; skill `ui-review` before push.
