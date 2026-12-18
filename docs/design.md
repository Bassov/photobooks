# Polka design language

The kit at `/uikit/` (source `uikit/src`) is the source of truth for the interface. Accept and look from `uikit#/demo`. Reference a page with `UI ref: uikit#/screen/<id>`, `uikit#/feature/<slug>`, `uikit#/full/<id>` or `uikit#/components/<section>`. The old kit is kept on the Archive page, `/uikit/#/archive`. The product is still in the old design until phase P rebuilds it: see `docs/design-old.md`.

The tables below are written from the kit's files (`uikit/src/styles/tokens.css`, `uikit/src/styles/type.css`, `uikit/src/ui/`, `uikit/src/components-page/sections/`, `uikit/src/pages/index.ts`); `scripts/design-doc.test.mjs` checks that every token, component folder and screen id is named here.

## Rules for agents

- Use the tokens and components named here.
- A new token or component enters this file in the same change.
- Design changes land in the kit first, or in the same PR.

## Principles

- No dot «·» between items. Separate with space, or write a phrase.
- No absolute white or black in the site's own interface. Surfaces are `--surface`, light text is
  `--on-ink`; `--page` (white) is book paper only.
- A side panel and the top bar are one material and meet on a hairline.
- Tool rows are icon buttons with the word and the key on hover; words stay on rare actions.
- The start screen with books is the books. The invitation fills the screen on the first run only.
- The product takes a folder of photos, never single photos (Chrome's file access makes that hard).
- Buttons have four forms and the form carries meaning: yellow fill for the one main action, grey
  tint for a standalone command, no background inside a bar or menu, hairline outline only for a
  field (value, choice, typing). Selected is one soft tint. Radius about 30 % of the height: 10 px from 32 px tall,
  8 px for smaller controls, 6 px nested; no pills; no shadows on controls.

## Tokens

`uikit/src/styles/tokens.css`, one table per `:root` block in the file's order. Value as written; Use is the file's comment on the token (or on the lines just above it).

### core/tokens.css

core/tokens.css — Light table: shared tokens for the shelf, the editor and the reel.

| Token              | Value                                                                                      | Use                                                                                                                                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--paper`          | `#f3f4f2`                                                                                  |                                                                                                                                                                                                                               |
| `--table`          | `#e8eae6`                                                                                  |                                                                                                                                                                                                                               |
| `--page`           | `#ffffff`                                                                                  | book paper only: pages, leaves, page miniatures                                                                                                                                                                               |
| `--surface`        | `#fafbf8`                                                                                  | The site's own surfaces and light text never use absolute white or black (Owner's rule, 4 Dec). Panels, bars, buttons, menus and fields sit on --surface; text on ink or on a photo is --on-ink.                              |
| `--on-ink`         | `#f4f5f1`                                                                                  |                                                                                                                                                                                                                               |
| `--ink`            | `#121311`                                                                                  |                                                                                                                                                                                                                               |
| `--ink-2`          | `#5b5f59`                                                                                  |                                                                                                                                                                                                                               |
| `--ink-3`          | `#8e928b`                                                                                  |                                                                                                                                                                                                                               |
| `--line`           | `rgba(18, 19, 17, 0.1)`                                                                    |                                                                                                                                                                                                                               |
| `--yellow`         | `#ffd400`                                                                                  |                                                                                                                                                                                                                               |
| `--c`              | `#00a3e0`                                                                                  |                                                                                                                                                                                                                               |
| `--m`              | `#e5007e`                                                                                  |                                                                                                                                                                                                                               |
| `--y`              | `#ffd400`                                                                                  |                                                                                                                                                                                                                               |
| `--k`              | `#121311`                                                                                  |                                                                                                                                                                                                                               |
| `--book`           | `#5b6b73`                                                                                  | overridden per book                                                                                                                                                                                                           |
| `--font-ui`        | `"Schibsted Grotesk", system-ui, -apple-system, "Segoe UI", sans-serif`                    |                                                                                                                                                                                                                               |
| `--font-mono`      | `"Schibsted Grotesk", system-ui, -apple-system, "Segoe UI", sans-serif`                    | Labels, hints and measurements use the UI face (tabular figures where they line up). The name is kept so the rules that use it need no change. Real monospace is --font-code: file names, keyboard keys and ruler ticks only. |
| `--font-code`      | `"Geist Mono", ui-monospace, "SF Mono", Menlo, monospace`                                  |                                                                                                                                                                                                                               |
| `--font-book`      | `"Newsreader", Georgia, "Times New Roman", serif`                                          |                                                                                                                                                                                                                               |
| `--r-paper`        | `2px`                                                                                      |                                                                                                                                                                                                                               |
| `--r-menu`         | `8px`                                                                                      |                                                                                                                                                                                                                               |
| `--r-pill`         | `999px`                                                                                    |                                                                                                                                                                                                                               |
| `--r-ctl`          | `10px`                                                                                     | controls: the radius is about 30 % of the height, so every size looks equally rounded; no shadows on controls; 32 px tall and more                                                                                            |
| `--r-sm`           | `8px`                                                                                      | 26 to 30 px tall, and a part inside a large control                                                                                                                                                                           |
| `--r-in`           | `6px`                                                                                      | a part inside a small control                                                                                                                                                                                                 |
| `--edge`           | `rgba(18, 19, 17, 0.16)`                                                                   | the outline of a field: a value, a choice, typing                                                                                                                                                                             |
| `--tint`           | `rgba(18, 19, 17, 0.07)`                                                                   | a standalone command                                                                                                                                                                                                          |
| `--tint-hover`     | `rgba(18, 19, 17, 0.11)`                                                                   |                                                                                                                                                                                                                               |
| `--tint-on`        | `rgba(18, 19, 17, 0.1)`                                                                    | selected, switched on, open                                                                                                                                                                                                   |
| `--shadow-contact` | `0 1px 1px rgba(18, 19, 17, 0.18)`                                                         | one light, above and slightly left                                                                                                                                                                                            |
| `--shadow-object`  | `0 1px 1px rgba(18, 19, 17, 0.16), 0 14px 28px -10px rgba(18, 19, 17, 0.28)`               |                                                                                                                                                                                                                               |
| `--shadow-lifted`  | `0 2px 2px rgba(18, 19, 17, 0.14), 0 30px 50px -16px rgba(18, 19, 17, 0.36)`               |                                                                                                                                                                                                                               |
| `--t-state`        | `120ms`                                                                                    |                                                                                                                                                                                                                               |
| `--t-move`         | `240ms`                                                                                    |                                                                                                                                                                                                                               |
| `--t-page`         | `520ms`                                                                                    |                                                                                                                                                                                                                               |
| `--t-open`         | `700ms`                                                                                    |                                                                                                                                                                                                                               |
| `--ease-out`       | `cubic-bezier(0.2, 0.8, 0.2, 1)`                                                           |                                                                                                                                                                                                                               |
| `--ease-spring`    | `linear(0, 0.19 5%, 0.56 12%, 0.86 20%, 1.02 28%, 1.07 35%, 1.06 43%, 1.02 55%, 1 70%, 1)` | spring, slight overshoot (stiffness ~260, damping ~24)                                                                                                                                                                        |

### kit.css top :root

kit.css top :root — the hairline (= --line) and the fill of a row under the pointer (ink 5.5 %).

| Token    | Value                     | Use |
| -------- | ------------------------- | --- |
| `--hair` | `rgba(18, 19, 17, 0.1)`   |     |
| `--fill` | `rgba(18, 19, 17, 0.055)` |     |

### kit.css Foundation :root

kit.css Foundation :root (stage rd-foundation, 5 December).

| Token             | Value                                                                                    | Use                                                                       |
| ----------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `--tint-press`    | `rgba(18, 19, 17, 0.15)`                                                                 | a command while it is held down (hover is 0.11)                           |
| `--edge-hover`    | `rgba(18, 19, 17, 0.3)`                                                                  | a field's outline under the pointer (at rest 0.16)                        |
| `--off`           | `rgba(18, 19, 17, 0.035)`                                                                | the ground of a disabled command or field                                 |
| `--yellow-hover`  | `#ffdb26`                                                                                | was a literal in editor.css                                               |
| `--yellow-press`  | `#f2c900`                                                                                |                                                                           |
| `--yellow-off`    | `color-mix(in srgb, var(--yellow) 36%, var(--surface))`                                  |                                                                           |
| `--r-float`       | `12px`                                                                                   | menus, popovers, dialogs, cards: was a literal in .k-menu, .k-pop, .k-out |
| `--r-bar`         | `14px`                                                                                   | the bar under the spread: was a literal in .k-bar                         |
| `--shadow-float`  | `0 0 0 1px var(--hair), 0 18px 40px -14px rgba(18, 19, 17, 0.36), var(--shadow-contact)` | as .k-menu                                                                |
| `--shadow-dialog` | `0 0 0 1px var(--hair), 0 40px 80px -30px rgba(18, 19, 17, 0.45)`                        | as .sheet                                                                 |

## Type

Three faces, self-hosted in `uikit/public/fonts/` (`fonts.css` holds the `@font-face` rules; the index of files and licences is `uikit/public/fonts/LICENCES.md`):

| Face                                                                | Token                      | Files                                                                                                                                                          | Scripts                            | Licence                                 |
| ------------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | --------------------------------------- |
| Schibsted Grotesk (variable, 400–900, roman)                        | `--font-ui`, `--font-mono` | `schibsted-grotesk-latin-wght-normal.woff2`, `schibsted-grotesk-latin-ext-wght-normal.woff2`                                                                   | Latin, Latin Extended. No Cyrillic | SIL OFL 1.1, `OFL-SchibstedGrotesk.txt` |
| Newsreader (variable, 200–800, optical size 6–72, roman and italic) | `--font-book`              | `newsreader-latin-opsz-normal.woff2`, `newsreader-latin-ext-opsz-normal.woff2`, `newsreader-latin-opsz-italic.woff2`, `newsreader-latin-ext-opsz-italic.woff2` | Latin, Latin Extended. No Cyrillic | SIL OFL 1.1, `OFL-Newsreader.txt`       |
| Geist Mono (variable, 100–900, roman)                               | `--font-code`              | `geist-mono-latin-wght-normal.woff2`, `geist-mono-latin-ext-wght-normal.woff2`, `geist-mono-cyrillic-wght-normal.woff2`                                        | Latin, Latin Extended, Cyrillic    | SIL OFL 1.1, `OFL-GeistMono.txt`        |

No Cyrillic text in the interface (program D9). Text on book pages and covers keeps the product's book fonts, Inter and Lora (their files are in the same folder for the Title font list, with Fraunces and the sample Lato).

The steps of `uikit/src/styles/type.css`:

| Class               | Font                            | Other                     |
| ------------------- | ------------------------------- | ------------------------- |
| `.pk-display`       | `800 30px/1.02 var(--font-ui)`  | `letter-spacing: -0.03em` |
| `.pk-page-title`    | `700 26px/1.1 var(--font-ui)`   | `letter-spacing: -0.02em` |
| `.pk-heading`       | `600 16px/1.2 var(--font-ui)`   | `letter-spacing: -0.01em` |
| `.pk-body`          | `500 14px/1.4 var(--font-ui)`   |                           |
| `.pk-control`       | `600 13.5px/1 var(--font-ui)`   |                           |
| `.pk-control-panel` | `600 12.5px/1 var(--font-ui)`   |                           |
| `.pk-label`         | `400 12.5px/1.4 var(--font-ui)` | `color: var(--ink-2)`     |
| `.pk-small`         | `400 12px/1.45 var(--font-ui)`  | `color: var(--ink-2)`     |
| `.pk-small-11`      | `400 11px/1.45 var(--font-ui)`  | `color: var(--ink-2)`     |
| `.pk-code`          | `400 12px/1 var(--font-code)`   | `letter-spacing: 0`       |
| `.pk-code-11`       | `500 11px/1 var(--font-code)`   | `letter-spacing: 0`       |
| `.pk-book`          | `var(--font-book)`              |                           |

## Theme and size

Light only: one theme, no switch, no `prefers-color-scheme` flip. One interface size: no size tokens and no size setting (program D8).

## Components

A row per folder of `uikit/src/ui/` (43 folders). Cards: the cards of the Components page (`uikit/src/components-page/sections/`) that import the folder, each at `uikit#/components/<section>`. States: what those cards force or set (`data-force`, `isDisabled`, `isInvalid`, `isPending`, selected, `isIndeterminate`); "default only" where they show none.

| Folder          | Files                                                 | Cards                                                                                                                                                                    | States the cards show                                    |
| --------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| `Badge`         | `Badge.css`, `Badge.tsx`                              | `#/components/badges`                                                                                                                                                    | default only                                             |
| `Button`        | `Button.css`, `Button.tsx`                            | `#/components/buttons`, `#/components/sizes`, `#/components/toolbars`, `#/components/lists`, `#/components/toasts-stacked`, `#/components/menus`, `#/components/dialogs` | busy, disabled, focus, hover, pressed, selected, typing  |
| `Checkbox`      | `Checkbox.css`, `Checkbox.tsx`                        | `#/components/choices`                                                                                                                                                   | disabled, focus, hover, indeterminate, invalid, selected |
| `CheckboxGroup` | `CheckboxGroup.css`, `CheckboxGroup.tsx`              | `#/components/choices`                                                                                                                                                   | disabled, focus, hover, indeterminate, invalid, selected |
| `Chip`          | `Chip.css`, `Chip.tsx`                                | `#/components/toggles`                                                                                                                                                   | disabled, focus, hover, open, selected                   |
| `Dialog`        | `Dialog.css`, `Dialog.tsx`                            | `#/components/dialogs`                                                                                                                                                   | typing                                                   |
| `Disclosure`    | `Disclosure.css`, `Disclosure.tsx`                    | `#/components/disclosure`                                                                                                                                                | disabled, hover                                          |
| `EmptyState`    | `EmptyState.css`, `EmptyState.tsx`                    | `#/components/loading-empty`                                                                                                                                             | default only                                             |
| `Field`         | `Field.css`, `Field.tsx`                              | none                                                                                                                                                                     | default only                                             |
| `FieldMessage`  | `FieldMessage.css`, `FieldMessage.tsx`                | none                                                                                                                                                                     | default only                                             |
| `Icon`          | `Icon.tsx`, `icons.ts`                                | `#/components/buttons`, `#/components/sizes`, `#/components/links-pointer`, `#/components/toolbars`, `#/components/bar-ends`, `#/components/lists`                       | busy, disabled, focus, hover, open, pressed, selected    |
| `IconButton`    | `IconButton.css`, `IconButton.tsx`                    | `#/components/icon-buttons`                                                                                                                                              | disabled, focus, hover, open, pressed                    |
| `Kbd`           | `Kbd.css`, `Kbd.tsx`                                  | `#/components/links`                                                                                                                                                     | disabled                                                 |
| `Link`          | `Link.css`, `Link.tsx`                                | `#/components/links`, `#/components/links-pointer`, `#/components/loading-empty`, `#/components/popover`                                                                 | disabled                                                 |
| `List`          | `List.css`, `List.tsx`                                | `#/components/lists`                                                                                                                                                     | disabled, hover, selected                                |
| `ListBox`       | `ListBox.css`, `ListBox.tsx`                          | `#/components/links`, `#/components/bar-ends`, `#/components/fields`, `#/components/select-list`                                                                         | disabled, hover, invalid, open                           |
| `Menu`          | `Menu.css`, `Menu.tsx`                                | `#/components/menus`                                                                                                                                                     | hover                                                    |
| `NumRange`      | `NumRange.css`, `NumRange.tsx`                        | `#/components/toolbars`, `#/components/menus`                                                                                                                            | hover                                                    |
| `NumberField`   | `NumberField.css`, `NumberField.tsx`                  | `#/components/links`, `#/components/fields`, `#/components/labels`                                                                                                       | disabled, hover, invalid, open                           |
| `PhotoTile`     | `PhotoTile.css`, `PhotoTile.tsx`                      | `#/components/loading-empty`, `#/components/photo-tiles`, `#/components/picture-wait`                                                                                    | focus, hover, selected                                   |
| `Picture`       | `Picture.css`, `Picture.tsx`, `usePhotoTrouble.ts`    | `#/components/picture-wait`                                                                                                                                              | default only                                             |
| `Popover`       | `Popover.css`, `Popover.tsx`                          | `#/components/popover`                                                                                                                                                   | default only                                             |
| `ProgressRow`   | `ProgressRow.css`, `ProgressRow.tsx`                  | `#/components/progress`                                                                                                                                                  | default only                                             |
| `Rule`          | `Rule.css`, `Rule.tsx`                                | `#/components/links`                                                                                                                                                     | disabled                                                 |
| `SearchField`   | `SearchField.css`, `SearchField.tsx`                  | `#/components/fields`                                                                                                                                                    | disabled, hover, invalid, open                           |
| `Section`       | `Section.css`, `Section.tsx`                          | `#/components/disclosure`                                                                                                                                                | disabled, hover                                          |
| `Segmented`     | `Segmented.css`, `Segmented.tsx`                      | `#/components/toggles`                                                                                                                                                   | disabled, focus, hover, open, selected                   |
| `Select`        | `Select.css`, `Select.tsx`, `snapGap.ts`              | `#/components/links`, `#/components/bar-ends`, `#/components/fields`, `#/components/select-list`                                                                         | disabled, hover, invalid, open                           |
| `Skeleton`      | `Skeleton.css`, `Skeleton.tsx`                        | `#/components/loading-empty`                                                                                                                                             | default only                                             |
| `Slider`        | `Slider.css`, `Slider.tsx`                            | `#/components/sliders`                                                                                                                                                   | disabled, focus, hover, open                             |
| `Spinner`       | `Spinner.css`, `Spinner.tsx`                          | none                                                                                                                                                                     | default only                                             |
| `StatusLine`    | `StatusLine.css`, `StatusLine.tsx`                    | `#/components/toast`                                                                                                                                                     | default only                                             |
| `Stepper`       | `Stepper.css`, `Stepper.tsx`                          | `#/components/sliders`                                                                                                                                                   | disabled, focus, hover, open                             |
| `Switch`        | `Switch.css`, `Switch.tsx`                            | `#/components/choices`                                                                                                                                                   | disabled, focus, hover, indeterminate, invalid, selected |
| `Tabs`          | `Tabs.tsx`                                            | `#/components/toggles`                                                                                                                                                   | disabled, focus, hover, open, selected                   |
| `TextArea`      | `TextArea.css`, `TextArea.tsx`                        | `#/components/labels`                                                                                                                                                    | open                                                     |
| `TextField`     | `TextField.tsx`                                       | `#/components/fields`, `#/components/labels`                                                                                                                             | disabled, hover, invalid, open                           |
| `Toast`         | `Toast.css`, `Toast.tsx`                              | `#/components/links-pointer`, `#/components/toast`                                                                                                                       | disabled                                                 |
| `ToastRegion`   | `ToastRegion.css`, `ToastRegion.tsx`, `toastQueue.ts` | `#/components/picture-wait`, `#/components/toasts-stacked`                                                                                                               | default only                                             |
| `ToolGroup`     | `ToolGroup.css`, `ToolGroup.tsx`                      | `#/components/toggles`, `#/components/toolbars`                                                                                                                          | disabled, focus, hover, open, selected                   |
| `Toolbar`       | `Toolbar.css`, `Toolbar.tsx`                          | `#/components/toolbars`                                                                                                                                                  | default only                                             |
| `Tooltip`       | `Tooltip.css`, `Tooltip.tsx`                          | `#/components/icon-buttons`, `#/components/popover`                                                                                                                      | disabled, focus, hover, open, pressed                    |
| `ViewToggle`    | `ViewToggle.css`, `ViewToggle.tsx`                    | `#/components/toggles`, `#/components/toolbars`                                                                                                                          | disabled, focus, hover, open, selected                   |

## Screens and features

A row per feature of `uikit/src/pages/index.ts` (`SCREENS`, in program order): 12 screens, 47 features. A screen is at `uikit#/screen/<id>` and `uikit#/full/<id>`, a feature at `uikit#/feature/<slug>`. Scenarios: the feature's scenario count. Hidden: reachable by address, not on the index.

| Screen                 | Title                      | Stage         | Feature slug               | Feature                                    | Kind        | Scenarios | Built |
| ---------------------- | -------------------------- | ------------- | -------------------------- | ------------------------------------------ | ----------- | --------- | ----- |
| `start`                | Start                      | rd-start      | `open-save-project`        | First run and the library folder           | interactive | 7         | yes   |
|                        |                            |               | `recents-home`             | Your books                                 | interactive | 20        | yes   |
|                        |                            |               | `unsupported-browser`      | The browser cannot run Polka               | interactive | 7         | yes   |
| `frame`                | Editor frame               | rd-frame      | `editor-chrome-toolbar`    | Top bar and Preview                        | interactive | 16        | yes   |
|                        |                            |               | `editor-shell-filmstrip`   | Photo tray                                 | interactive | 11        | yes   |
|                        |                            |               | `photo-bar`                | Photo bar                                  | interactive | 6         | yes   |
| `book`                 | Whole book and spreads     | rd-book       | `spread-list-panel`        | Whole book                                 | interactive | 15        | yes   |
|                        |                            |               | `book-making`              | The book is made                           | interactive | 7         | yes   |
|                        |                            |               | `drag-place-replace`       | Place and replace photos                   | interactive | 8         | yes   |
|                        |                            |               | `crop-in-frame`            | Crop in the frame                          | interactive | 2         | yes   |
|                        |                            |               | `pasteboard-workspace`     | Spread on the table                        | interactive | 7         | yes   |
|                        |                            |               | `layouts-shuffle`          | Layouts and Shuffle                        | interactive | 12        | yes   |
|                        |                            |               | `missing-files`            | Missing files                              | interactive | 10        | yes   |
|                        |                            |               | `tray-photos`              | Remove photos and folder access            | interactive | 9         | yes   |
|                        |                            |               | `designed-spread`          | A spread made in Design                    | interactive | 10        | yes   |
| `book-ends` (hidden)   | Single first and last page | rd-book       | `single-pages`             | Single first and last page                 | interactive | 11        | yes   |
| `design`               | Design                     | rd-design     | `frame-selection-handles`  | Frames and handles                         | interactive | 20        | yes   |
|                        |                            |               | `frame-context-menu`       | Frame menu, copy and delete                | interactive | 10        | yes   |
|                        |                            |               | `layout-grids-settings`    | Grid settings                              | interactive | 4         | yes   |
|                        |                            |               | `layout-grids-render-snap` | Grid, guides and snap                      | interactive | 8         | yes   |
|                        |                            |               | `text-frames`              | Text frames                                | interactive | 20        | yes   |
|                        |                            |               | `inspector`                | Inspector                                  | interactive | 13        | yes   |
|                        |                            |               | `photos-in-design`         | Photos in Design                           | interactive | 13        | yes   |
|                        |                            |               | `design-cover-narrow`      | Design on the cover and in a narrow window | interactive | 5         | yes   |
| `masters`              | Masters                    | rd-masters    | `masters-row`              | Masters row                                | interactive | 11        | yes   |
|                        |                            |               | `parent-spreads`           | Editing a master                           | interactive | 12        | yes   |
|                        |                            |               | `master-tag`               | A spread's master                          | interactive | 7         | yes   |
|                        |                            |               | `master-items`             | A master's items on a spread               | interactive | 17        | yes   |
| `cover`                | Cover and Book settings    | rd-cover      | `cover-editor`             | Cover and spine                            | interactive | 57        | yes   |
|                        |                            |               | `endpapers`                | Endpapers                                  | interactive | 11        | yes   |
|                        |                            |               | `book-settings`            | Book settings                              | interactive | 11        | yes   |
| `finish`               | Finish                     | rd-finish     | `finish-sheet`             | The Finish sheet                           | interactive | 11        | yes   |
|                        |                            |               | `pdf-export`               | Print-ready PDF                            | interactive | 15        | yes   |
|                        |                            |               | `in-app-publish`           | Publish online                             | interactive | 8         | yes   |
|                        |                            |               | `static-export`            | Save website to a folder                   | interactive | 7         | yes   |
| `settings`             | Settings                   | rd-settings   | `site-settings`            | Settings                                   | interactive | 12        | yes   |
|                        |                            |               | `settings-hosting`         | Hosting key                                | interactive | 12        | yes   |
|                        |                            |               | `settings-hosting-setup`   | Setting hosting up                         | interactive | 12        | yes   |
|                        |                            |               | `settings-print-shops`     | Print shops                                | interactive | 9         | yes   |
| `shelf`                | Shelf                      | rd-shelf      | `personal-site`            | The shelf                                  | interactive | 21        | yes   |
|                        |                            |               | `site-lightbox`            | Reader, full screen and zoom               | interactive | 17        | yes   |
|                        |                            |               | `site-preview-mode`        | Preview from the editor                    | interactive | 6         | yes   |
| `shelf-parts` (hidden) | Shelf parts                | rd-shelf      | `shelf-book` (hidden)      | The book object                            | interactive | 3         | yes   |
|                        |                            |               | `shelf-limit` (hidden)     | The long row's limit                       | interactive | 3         | yes   |
| `kit-sample` (hidden)  | Kit sample                 | rd-foundation | `kit-sample`               | Kit sample                                 | interactive | 2         | yes   |
|                        |                            |               | `kit-sample-long` (hidden) | Kit sample, many scenarios                 | interactive | 16        | yes   |

## How the product reads the kit

The product imports the kit's files where they lie: no copy, no package build. The new interface tree is `src/polka/` (`src/polka/README.md`).

- **Doors.** `src/polka/kit.ts` is one `export * from '../../uikit/src/ui/<Name>/<Name>'` per folder of `uikit/src/ui/`, in folder order, nothing else. `src/polka/kit.css` imports, in the kit's order, `uikit/public/fonts/fonts.css`, `uikit/src/styles/tokens.css`, `type.css`, `base.css`; the tree's mount imports it once, first. Every other file of the tree imports components from `./kit`. More of the kit comes in by a wave's Spec, one door line at a time.
- **Prefixes.** The tree's own classes start with `po-`; kit classes (`pk-…`, state `is-…`) are used as the kit writes them. No Tailwind.
- **One size, book faces.** No `--ui-scale`, `--app-*`, `zoom` or `uiScale` in the tree (D8). Books keep `Inter Variable` / `Lora Variable`; the tree does not use `--font-book`, `.pk-book` or Newsreader (D9).
- **Kit types.** `uikit/src/ui/` passes the product's type check (`exactOptionalPropertyTypes`) as well as the kit's.
- **Checks.** `pnpm check:polka-tree` (T1 door, T2 no Tailwind, T3 one size, T4 tokens, T5 book face, T6 closed door; to add a door line, edit `scripts/polka-tree.doors.json`; do not read the script); `.dependency-cruiser.cjs` (`kit-through-the-door`, `door-takes-components`, `kit-ui-stays-closed`, `polka-no-old-ui`, `polka-no-old-screens`, `old-no-polka`); `scripts/assert-no-uikit-in-app-bundle.mjs` keeps the kit's pages out of the app bundle; `vite.config.ts` dedupes `react`, `react-dom`, `react-aria-components`.

**Seeing the new interface.** Add `?ui=polka` to the product's address (other query parts such as `testLibrary` or `fixture` work beside it); `?ui=old` goes back. The choice is remembered per browser as `localStorage['photobooks.ui.tree.v1']`, read once per load, and marked as `<html data-ui="old|polka">`. `src/main.tsx` loads one tree, each its own chunk with its own CSS (`src/oldTree.ts` with `styles/app.css`, `src/polka/mountPolka.tsx` with `kit.css`); the new tree holds the interface size at 1 and leaves the saved size alone. `src/polka/PolkaApp.tsx` shows `src/polka/screens/<surface>.tsx` in `<main class="po-root" data-surface>`; a surface not rebuilt yet shows the kit's `EmptyState` with a `Link` back to the present interface (`NotRebuilt`).

## Chrome and book content

| Layer        | Owns                                                                               |
| ------------ | ---------------------------------------------------------------------------------- |
| Chrome       | Top bar, dock, filmstrip, inspector, dialogs, toasts — Polka tokens + components   |
| Book content | Page paper, photo pixels, captions as document data — not restyled by chrome fills |

## Copy tone

Short, plain, local-first. Prefer verbs users do (“Grant access”, “Open library”). Errors name the next step. No marketing fluff in editor chrome. Status strings stay scannable (save: Saved / Saving… / Error).

## Not in the new design

- No radio buttons and no two-ended range slider (program D10.1).
- No walkthrough until after phase P (program D10.3).
