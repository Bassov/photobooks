## Implementation

- [ ] 1. Kit: `SetupWayView`'s token field as a native uncontrolled input; optional `fail` block; kit unit pin (no `value` attribute, not in `innerHTML`).
- [ ] 2. Door: `SetupWayView` (+ `SetupSteps` if needed) in `kitSettings.ts` and `SETTINGS_MODULES`.
- [ ] 3. `setupModel.ts` + `useSetup.ts` + unit tests.
- [ ] 4. `SetupHost.tsx` (token read once and emptied, focus) + unit test.
- [ ] 5. `sections/Hosting.tsx`: way switch, swap links, focus after setup; its test.
- [ ] 6. `e2e/polka-hosting-setup.spec.ts` HS01–HS12 (H7–H15) with paint checks and the token pin; P45b e2e opens the keys way through the swap link.

## Manual test scenarios

1. `?ui=polka`, Settings › Hosting with no key: step 1; a right-shaped token turns `Continue` on; pressing it empties the field and shows `Checking…`.
