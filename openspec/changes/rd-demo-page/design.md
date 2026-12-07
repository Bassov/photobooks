## Decisions

1. `Product` draws one part per screen (`parts/*`); each mounts its stage's demo as is, from a start built of the
   session where the demo takes a start, else from its scenario name (gaps listed in the PR).
2. A part's key is its screen and `Session.jumps` (bumped by `jump` / `startOver`): a jump remounts the stage's demo,
   later joins (X5 on) keep it mounted.
3. Cross-fade: the old part stays `inert` and fades out over `--t-move` / `--ease-out` while the new fades in; a cut
   under reduced motion and `still=1`, as spec 4.4 says.
4. `?scenario=` / `&note=` are taken once (before the first paint on entry, so no fade), then `replaceState` to
   `#/demo` keeping `still=1`, so Back finds the demo where it was left.
5. `#/full/demo`: `Product` alone in `pk-full`, title `Demo`; the index's `Button` live (`onPress` → `#/demo`).

Kit tokens only (`--t-move`, `--ease-out`); skill `ui-review` before push.

## Touch-set & Test Plan

| Path                                            |
| ----------------------------------------------- |
| `uikit/next/src/demo/Product.tsx`               |
| `uikit/next/src/demo/Product.css`               |
| `uikit/next/src/demo/parts/StartPart.tsx`       |
| `uikit/next/src/demo/parts/BookPart.tsx`        |
| `uikit/next/src/demo/parts/SettingsPart.tsx`    |
| `uikit/next/src/demo/parts/SitePart.tsx`        |
| `uikit/next/src/demo/parts/UnsupportedPart.tsx` |
| `uikit/next/src/demo/address.ts`                |
| `uikit/next/src/demo/address.test.ts`           |
| `uikit/next/src/demo/DemoPage.tsx`              |
| `uikit/next/src/demo/session.ts`                |
| `uikit/next/src/demo/session.test.ts`           |
| `uikit/next/src/kit/App.tsx`                    |
| `uikit/next/src/kit/FullPage.tsx`               |
| `uikit/next/src/kit/title.ts`                   |
| `uikit/next/src/kit/IndexPage.tsx`              |
| `e2e/kit-next-index.spec.ts`                    |
| `e2e/kit-next-demo-page.spec.ts`                |
| `e2e/kit-next-demo-strip.spec.ts`               |

Tests: unit `address.test.ts`, `session.test.ts`; e2e one test per Done-when check, each place with zero page errors.
