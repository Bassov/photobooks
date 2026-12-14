## Implementation

- [x] 1. Schema: optional trimmed `name` (≤60 code points) on a frame style (`src/core/schema.ts`; `src/core/ops/frameLook.test.ts` "frame style name in the schema").
- [x] 2. `newFrameStyle { name? }` cleans and stores the name, never copies the source name (`src/core/ops/frameLook.ts`, `src/core/ops/applyBookOp.ts`; tests "newFrameStyle keeps a person name").
- [x] 3. `frameStyleName(id, style?)` gives the name, else preset / `Style <n>` (tests "frameStyleName gives the name").
- [x] 4. Undo/redo of the op restores the name (`src/editor/bookHistoryFrameStyle.test.ts`).

## Manual test scenarios

N/A — core only; no UI sets or shows a name yet.
