# review-f4-save-error

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item review-f4-save-error
Status: done

## Scope

Outside code review finding #4 (verifier section "## 4."): a book write that throws (permission revoked, disk full, file locked) is never reported. `persistBookSnapshot` only turns a returned `!ok` into the `error` save phase; a thrown `saveBook` escapes the `try/finally` save task, so the indicator cycles "Saving…" / "Unsaved", and through `flushPendingSaveBeforeRelease` the phase sticks at `saving` and the Library button does nothing.

- [x] Unit test: a rejecting `saveBook` shows "Save failed" within 2 s (fails on main, passes after)
- [x] Unit test: a throw during the flush before release leaves the phase out of `saving`; a later save runs once the write works again
- [x] Unit test: Library after a thrown save stays with the "Could not save changes…" message, then leaves once the write works
- [x] Fix: a thrown `saveBook` becomes a typed save failure at the one call in `persistBookSnapshot` (covers autosave, Ctrl+S, the flush before leave / reload / page leave)
- **Browser check:** none (the failure needs a real platform write error; the in-memory e2e library cannot throw); unit tests drive the session API
- **Done when:** the three tests above pass and fail on main
- **Hard nos:** no `uikit/**`, no craft-flag stores, no `src/core/pdf/**` / `src/core/print/**` / `src/editor/print/**`; no interface or design changes
