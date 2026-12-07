## Implementation

- [x] 1. Models: `standingAt(place)` in `say.ts`, `backToPolka()` in `session.ts`, `formOf` in `Strip/form.ts`, unit tests (`say.test.ts`, `session.test.ts`, `Strip/form.test.ts`)
- [x] 2. `Strip/PlaceSelect.tsx`, `StripLine.tsx`, `StripMore.tsx`, `DemoStrip.tsx` + `.css` (three forms, hit areas, layer)
- [x] 3. `DemoPage.tsx` + `.css`; `kit/App.tsx` route `demo` without `KitBar`; `kit/title.ts` `Demo, Polka UI kit`
- [x] 4. `e2e/kit-next-demo-strip.spec.ts` (Done when): 9 tests green

## Manual test scenarios

1. `/uikit/next/#/demo` at 1440: strip 36, crumbs, select `First run`, link, empty line, `Start over`, `Full view`.
2. Open the select, pick `Published site`: the standing line with `Back to Polka`; press it: `Books`.
3. `Start over`: the note `Started over. …` in ink 500, gone after 6 s.
4. At 880: `…` holds `Its page in the kit`, `Start over`, `Full view` (on the site `Back to Polka` first).
5. At 390: the `UI kit` arrow, the select to `…`, no line.
