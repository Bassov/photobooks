## Design

- Schema: `frameStyles[id].name?` — trimmed, non-empty, at most 60 code points (`FRAME_STYLE_NAME_MAX`). Strict at parse like the colour fields; the op cleans input so it never writes an invalid name.
- Op: `newFrameStyle { name? }` → `newFrameStyleFromFrame(…, name?)`: trim, cut to 60 code points, trim the cut end; blank → no `name`. The copied source look drops its own `name` (two styles must not share one by accident).
- Read: `frameStyleName(id, style?)` — `style.name`, else preset name, else `Style <n>`. Second argument optional, so editor callers compile and show today's words.
- Resolve: `resolveFrameStyle` copies only look fields, so `name` never reaches paint or export.
- History: snapshot-based (`frameStyles` in the snapshot); the step word stays `New frame style`, `bookHistory.ts` unchanged.

## Touch set

| Path                                        |
| ------------------------------------------- |
| `src/core/schema.ts`                        |
| `src/core/ops/frameLook.ts`                 |
| `src/core/ops/applyBookOp.ts`               |
| `src/core/ops/frameLook.test.ts`            |
| `src/editor/bookHistoryFrameStyle.test.ts`  |
| `openspec/specs/layout-geometry/spec.md`    |
| `docs/roadmap/P5/polka-frame-style-name.md` |
