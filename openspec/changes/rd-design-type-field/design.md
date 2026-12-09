## Decisions

1. The page ↔ field rule lives in `useTyping`: a capture `focusin` inside `.pk-insp-area` ends typing; when typing
   starts and the selection lies in the field, `removeAllRanges()` and the field is blurred (the page's keys reach
   the page). Callers: `DesignDemo` and `MasterSurface` unchanged (both call the shared `useTyping`); `FramePanel`
   passes `fieldPick`.
2. The chip's pick (`TextSection` `PartsField`): on `selectionchange` while the field has the focus, each chip gets
   `data-picked` when `Selection.containsNode(chip, false)`; all off on blur.
3. TX20's `fieldPick: [from, to]` (text indices) on `TextStart`; `TextSection` focuses the field on mount and selects
   that range (`placeCaret` generalised to `placeRange`). TX20's start is `01`'s nn 1 without `typing`.
4. "A click on the page's words" after the field (Spec §3): a frame not typed in takes the caret by a double click
   (Spec 1.4), so the check double-clicks.
5. Look: Spec 1.6's literal `rgba(18, 19, 17, 0.16)` and `var(--ink)` (the page's ground uses the same literal in
   `TextFrame.css`; `Inspector.css` already holds the chip's 9 %); no new token. Skill `ui-review` before push.

## Touch-set & Test Plan

| Path                                                               | Why                          |
| ------------------------------------------------------------------ | ---------------------------- |
| `uikit/next/src/design/demo/useTyping.ts`                          | decision 1                   |
| `uikit/next/src/design/Inspector/TextSection.tsx`                  | decisions 2, 3               |
| `uikit/next/src/design/Inspector/Inspector.css`                    | Spec 1.6 rules               |
| `uikit/next/src/design/demo/FramePanel.tsx`                        | `TextStart.fieldPick`        |
| `uikit/next/src/design/scenarios/text-frames/02-text-inspector.ts` | TX20                         |
| `e2e/kit-next-design-type-field.spec.ts`                           | §3 D30 list, paint by pixels |

- Tests: e2e (happy TX20, interact TX13, empty: no `data-picked`); D26–D29 specs re-run. No count pin moves.
