## Decisions

1. Types are imported from the stages; Settings keeps a `HostingStart` (what `SettingsDemo` mounts from), not the
   running `HostState`.
2. `OpenBook` lives in `demo/book.ts`; an empty frame is `photos[k] === null`, its page by the frame's centre.
3. The session is one module store read through `useSyncExternalStore`; it also carries the strip's line.
   `startOver()` includes the note `over` (the strip and `jump("First run")` both want it).
4. `walk.ts` is the shape only (`Walk`, `WalkContext`, `useWalk`); joins come with X5+.
5. `secondTitle(title, taken)`: the title when free, else the first free `title (n)` from 2.

## Touch-set & Test Plan

| File                                  | Why                                                |
| ------------------------------------- | -------------------------------------------------- |
| `uikit/next/src/demo/places.ts`       | places, `placeOf`                                  |
| `uikit/next/src/demo/say.ts`          | texts                                              |
| `uikit/next/src/demo/session.ts`      | store, `jump`                                      |
| `uikit/next/src/demo/walk.ts`         | context                                            |
| `uikit/next/src/demo/book.ts`         | `OpenBook`                                         |
| `uikit/next/src/demo/places.test.ts`  | spec 4.1 rows                                      |
| `uikit/next/src/demo/say.test.ts`     | `SAY`, host                                        |
| `uikit/next/src/demo/session.test.ts` | `jump`, `startOver`                                |
| `uikit/next/src/demo/book.test.ts`    | helpers                                            |
| `vite.config.ts`                      | gate config, stricter: Vitest runs the kit's tests |

- Reuse: the stages' sample constants and `kit/router.ts` `href`.
