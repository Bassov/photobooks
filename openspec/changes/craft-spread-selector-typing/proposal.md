## Proposal

Roadmap: `docs/roadmap/P5/craft-spread-selector-typing.md` (scope / Done when / Browser / Perf SoT).

### Scope out

- Keymap / interaction mode (step 9), typed hit-testing (step 10); `installEditorKeys` stays in `galleryDrop.ts`.
- `src/site/book/{readerGeo,roomLayout}.ts` (site lane #1080).

### Delta / Risk

- Per-caller typing answers may change (select now counts; toggle-type inputs no longer block Delete / Enter); the PR names each. No spec delta.
