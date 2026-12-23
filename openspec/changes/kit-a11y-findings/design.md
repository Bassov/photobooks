## Decisions

1. Contrast: `--ink-2` (#5b5f59), the kit's ink between `--ink` and `--ink-3`: 6.4:1 on #fafbf8, 6.0:1 on #f3f4f2, quieter than `--ink`. A later step's number goes with its title.
2. RAC `ToggleButtonGroup` is `role="group"` inside `Toolbar` but keeps `aria-orientation`; `ViewToggleGroup` renders via RAC `render` and keeps it only on a `toolbar`.
3. Cover title lines are block spans with no space; a space text node goes between them so the visible text matches the name.
4. `isTypingTarget` counts `[aria-haspopup="listbox"]` (Select trigger) and `[data-trigger="Select"]` (its open list); every caller stands down.

## Touch-set & Test Plan

| File                                              | Why         |
| ------------------------------------------------- | ----------- |
| `uikit/src/frame/SavingWord/SavingWord.css`       | ink-2       |
| `uikit/src/ui/Field/Field.css`                    | ink-2       |
| `uikit/src/ui/NumberField/NumberField.tsx`        | comment     |
| `uikit/src/settings/SetupSteps/SetupSteps.css`    | ink-2       |
| `uikit/src/ui/ViewToggle/ViewToggle.tsx`          | orientation |
| `uikit/src/cover/CoverText/CoverText.tsx`         | line spaces |
| `src/editor/isTypingTarget.ts`                    | Select      |
| `src/editor/isTypingTarget.test.ts`               | unit        |
| `e2e/polka-a11y.spec.ts`                          | list empty  |
| `e2e/polka-select-keys.spec.ts`                   | Select keys |
| `e2e/kit-next-frame-topbar.spec.ts`               | pin         |
| `e2e/kit-next-fields.spec.ts`                     | pin         |
| `e2e/kit-next-rd-foundation-field-labels.spec.ts` | pin         |
| `e2e/kit-next-settings-setup.spec.ts`             | pin         |

- Tests: `polka-a11y` (axe, both schemes); `polka-select-keys`: letter on the trigger, in the open list (no tool), off the Select (Frame picked); unit `isTypingTarget`; the four kit colour pins.
