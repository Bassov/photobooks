## ADDED Requirements

### Requirement: Frame style name

A book frame style MAY hold a person's `name` (trimmed, non-empty, at most 60 letters); a book without it loads and resolves unchanged, and the name never changes how a frame paints. The `newFrameStyle` op SHALL take an optional name, trim it, cut it to 60 letters and store none when blank, never copying the source style's name. A style's display name SHALL be its `name`, else the preset name, else `Style <n>`.

#### Scenario: Named new style

- **WHEN** `newFrameStyle` runs with name `"  Warm  "`
- **THEN** the new style stores `name: "Warm"` and is shown as `Warm`; undo removes it and redo restores the name
