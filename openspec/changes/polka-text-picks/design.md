## Decisions

1. `usePicks.pickPress` mirrors the kit demo's `useTyping.click` (count 1 / Shift / drag by `placeAt`, 2 a word, 3 a
   paragraph) into `state/typing`; `TypingField` already mirrors that into the field, so keys stay the browser's.
   Count = the table's `mousedown` `detail`, as the kit `DesignTable`.
2. Turned frame: `TypingLayer` tags the engine's `.spread-frame` `data-turned` (kit `upright`); picks turn the pointer
   back about the frame's middle and read with the turn off.
3. Copy / cut write `bookText` of the pick (`{tag}`) as `text/plain`; cut deletes by `setRangeText` + `input`
   (`execCommand` is banned by `no-deprecated`; the stay's book step holds it). A paste holding a `{tag}` inserts the part via `fieldText` only in a live (template) frame (`isLive`); a static frame keeps a pasted `{tag}` as words, as core `editText` does.
4. A handle held while typing swallows every key but Esc at window capture; Esc stays `usePress`'s (restores by
   `discardStep`, the field never hears it). Hooked from `useTextTool`.
5. No new look: the ground is the kit `TextMarks` (`.pk-text-pick`, its tokens); no CSS or tokens change.

## Touch-set & Test Plan

- Files:

| Path                                                      | Why       |
| --------------------------------------------------------- | --------- |
| `src/polka/editor/design/text/usePicks.ts`                | new       |
| `src/polka/editor/design/text/usePicks.test.ts`           | new       |
| `src/polka/editor/design/text/useSizeWhileTyping.ts`      | new       |
| `src/polka/editor/design/text/useSizeWhileTyping.test.ts` | new       |
| `src/polka/editor/design/text/useTextTool.ts`             | hook-in   |
| `src/polka/editor/design/text/useTextTool.test.ts`        | hook-in   |
| `src/polka/editor/design/text/TypingField.tsx`            | clipboard |
| `src/polka/editor/design/text/TypingField.test.tsx`       | clipboard |
| `src/polka/editor/design/text/TypingLayer.tsx`            | turn tag  |
| `src/polka/editor/design/text/TypingLayer.test.tsx`       | turn tag  |
| `e2e/polka-design-text-picks.spec.ts`                     | X4–X6     |
| `docs/roadmap/P5/polka-text-picks.md`                     | item      |

- Tests: unit per file (happy-dom, real stores); e2e X4 ground rows vs glyphs against the kit ±0.5 px + paint, X5
  real clipboard, X6 stills, one step, Esc held.
