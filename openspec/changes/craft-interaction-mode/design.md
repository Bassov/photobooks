## Decisions

1. New `src/editor/interactionMode.ts`, a sibling of `editorKeysGate.ts` (extending the gate would make an import cycle through `isTypingTarget`). It owns `spaceHeld` with ONE window capture keydown / keyup / blur listener set, refcounted by `installInteractionMode()`; consumers install before their own listeners, so the store runs first.
2. "Held" uses the camera's rule (the one that pans): Space keydown not on a typing target and not while keys are suspended; any Space keyup or window blur clears it.
3. `interactionMode(target)` names the mode (dialog / typing / pan / gesture / crop / idle); `mayRunEditorShortcut(event)` refuses dialog, typing and pan. Tool keys and chrome panel keys use it.
4. Camera, `EditorFrame` (`data-panning`), tool keys and `frameGesture` read the store; their own Space listeners and the `[data-panning]` DOM query go.
5. UI: no new tokens or primitives; the cursor rules are unchanged, so `ui-review` is N/A.

## Touch-set & Test Plan

| File                                         | Why                           |
| -------------------------------------------- | ----------------------------- |
| `src/editor/interactionMode.ts`              | new store                     |
| `src/editor/usePasteboardCamera.ts`          | camera reads the store        |
| `src/editor/EditorFrame.tsx`                 | `data-panning` from the store |
| `src/editor/installEditorChromeKeys.ts`      | no own Space tracking         |
| `src/editor/installEditorToolKeys.ts`        | gate from the store           |
| `src/editor/frameGesture.ts`                 | Space from the store          |
| `src/editor/interactionMode.test.ts`         | unit                          |
| `src/editor/installEditorChromeKeys.test.ts` | unit                          |
| `src/editor/installEditorToolKeys.test.ts`   | unit                          |
| `src/editor/cameraGesture.test.tsx`          | unit (blur)                   |
| `src/editor/EditorFrame.test.tsx`            | unit                          |
| `e2e/design-r2-toolbar-kitset.spec.ts`       | e2e pan / no pan              |

- Reuse `createFlagStore`, `isTypingTarget`, `editorKeysSuspended`, `isEditorGestureActive`, `getCropTarget`.
- Tests: unit Space down / up / blur, typing target, suspended, gesture, crop → mode and gate; camera blur drops the arm; e2e Space + drag moves the spread (bounding box), Space typed in the book title then drag does not.
