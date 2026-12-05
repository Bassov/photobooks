# rd-foundation-main-green

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-main-green
Status: done

## Scope

Fix-forward for red main after F4 fields (#759), F5 choices (#761) and F9 foundations (#764) merged in parallel; kit only, `uikit/next/`.

- [ ] `e2e/kit-next-fields.spec.ts` "the Fields group" expects the Spec's Fields group: Fields (12), Select and list (4), Choices (8), Labels and messages (6), Sliders and stepper (6).
- [ ] Field's label rule no longer restyles the Label type role: `Field.css` scopes `.pk-label` to `.pk-field > .pk-label`; the Type card's Label reads 12.5 / 1.4, Field labels stay 12 above and 12.5 beside.
- [ ] No other `uikit/next/src/ui/*/*.css` selector reuses a type-role class bare.
- [ ] `e2e/kit-next-fields.spec.ts` and `e2e/kit-next-foundations.spec.ts` pass (burn-in ×3); all `e2e/kit-next-*.spec.ts` stay green; no expected value loosened.
- **Browser check:** kit `/uikit/next/` components page: side list Fields group shows five rows; the Type card's Label specimen is 12.5 px.
