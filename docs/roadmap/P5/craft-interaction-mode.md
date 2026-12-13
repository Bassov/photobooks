# craft-interaction-mode

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item craft-interaction-mode
Status: done

Craft review step 9, part a (comment 13). Space-held is tracked independently in several files and every key installer checks "typing / dialog open / mode" its own way. One interaction-mode source on top of `src/editor/editorKeysGate.ts` knows whether Space is held (pan) and which mode the editor is in; the key installers read it instead of their own copies.

## Scope

- [x] One store (`editorKeysGate.ts` or a sibling `interactionMode.ts`): `spaceHeld` plus the current mode (idle / typing / dialog / gesture / crop, from what the code already distinguishes), with one keydown/keyup/blur listener; window blur resets Space.
- [x] The independent Space trackers read the one store and their own listeners go (count before/after in the PR body, `git grep`).
- [x] Key installers ask the store "may this shortcut run" instead of repeating the typing-target + dialog checks where the rule is the same; differing rules stay and are listed in the PR body.
- [x] Behaviour changes only where the old copies disagreed, each named in the PR body.
- [x] Unit tests: Space down/up/blur, typing target, dialog open → the gate answers per mode.
- [x] e2e: hold Space and drag pans the spread; Space typed in a text box does not pan (position check, not only DOM).
- [x] ≤6 product source files besides tests; the keymap table is part b.
- **Browser check:** hold Space and drag on the pasteboard: the spread moves; type a space in a Book settings text box: the spread stays put.

## Done

`src/editor/interactionMode.ts` owns the held Space (one window keydown / keyup / blur set) and names the mode; the camera, `EditorFrame`, tool keys and `frameGesture` read it. Space trackers 4 → 1. Tool and chrome panel keys use `mayRunEditorShortcut`; the other installers keep their own gates until part b.
