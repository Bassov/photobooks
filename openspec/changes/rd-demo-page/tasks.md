## Implementation

- [x] 1. `demo/parts/*`: the five parts mounting the stages' demos from starts made of the session (`kit-next-demo-page.spec.ts` eleven places, no page error)
- [x] 2. `demo/Product.tsx` + `.css`: the part of the session's screen, cross-fade 240 ms, a cut under reduced motion / `still=1`; `Session.jumps` (`session.test.ts`; e2e cross-fade tests)
- [x] 3. `demo/address.ts` + `DemoPage`: `?scenario=` jump once, `&note=`, `replaceState` to `#/demo` keeping `still=1` (`address.test.ts`; e2e address, Back, reload)
- [x] 4. `kit/FullPage.tsx`, `kit/title.ts`: `#/full/demo`; `kit/App.tsx` passes the scenario (e2e Full view, title)
- [x] 5. `kit/IndexPage.tsx`: `Open the demo` live; `e2e/kit-next-index.spec.ts` (enabled, leads to `#/demo`)
- [x] 6. `e2e/kit-next-demo-page.spec.ts`: the §6 X3 checks and the eleven places without page errors

## Manual test scenarios

1. `/uikit/next/#/` → `Open the demo`: the first run under the strip.
2. Pick each place in the select: its screen fades in; `Its page in the kit`, then Back: the same place.
3. `Full view`: the same place without the strip.

- problem (harness): `pnpm agent manual-qa` waits for the prod editor shell and cannot drive the kit; the walk is
  covered by `e2e/kit-next-demo-page.spec.ts` (21 passed: the index button, eleven places with no page error and no
  page scroll, Back, reload, Full view, cross-fade and reduced motion) and `pnpm uikit:qa:quick` (63 passed,
  console errors 0).
