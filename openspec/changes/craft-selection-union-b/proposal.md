## Proposal

Roadmap: `docs/roadmap/P5/craft-selection-union-b.md` (scope / Done when / Browser SoT).

### Scope out

- Masters tab context as a union case and the `MasterSection.tsx` clear: follow-up `craft-selection-masters` (6-file cap).
- Keymap / `editorKeysGate.ts` (step 9).

### Delta / Risk

- Crop now ends when a cover, endpaper, Book settings, another frame or a multi-selection is picked by any path (pointer paths already ended it via the crop gesture's pointerdown).
- No spec delta: editor-internal state shape; specified crop / selection behaviour is unchanged.
