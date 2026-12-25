## Decisions

1. Cause: `regrantPhotoFolder` (`src/editor/photoRootSession.ts`) set `photoAccessPhase = 'idle'` on `denied`: the bar left and `withheldPhotoRootId()` turned null, so every photo counted missing. Fix: on `denied` the phase stays `permission-required`; a snapshot field `photoAccessRefused` turns true and resets (in `emit`) once the phase leaves it, and on restore.
2. Kit `TrayNotice` gains `why: "refused"` ("Access to <folder> was refused." / "The files are still there. Allow access to read them."); button and Finish tip as `ask`. Same primitive and tokens, no new token.
3. Tray `Check for new photos` and review `Check the folder again` call `regrantPhotoFolder()` while the folder is withheld; refused again, they report nothing.
4. Security: no new permission request path (user press only).

## Touch-set & Test Plan

- `src/editor/photoRootSession.ts` + `.test.ts`: denied keeps phase, refused flag, reset.
- `src/polka/editor/tray/TrayHost.tsx` + `.test.tsx`: refused notice; check asks first.
- `src/polka/editor/missing/ReviewHost.tsx` + `.test.tsx`: check asks first.
- `uikit/src/book/TrayNotice/TrayNotice.tsx` + `.test.ts`: `refused` words.
- `e2e/polka-trip-refused.spec.ts`: the tester's steps (happy: refused notice + kept button painted on top; interact: check asks again, Allow reads).
- `e2e/polka-folder-change-keeps-pages.spec.ts`: F1 button stays after refusal.
- `openspec/changes/ask-again-after-refused-access/specs/editor-shell/spec.md`: delta.
