## Proposal

Roadmap: `docs/roadmap/P5/demo-wait-paper.md`. UI ref: uikit#/feature/pasteboard-workspace.

### Scope out

- Cover, endpaper, loose prints, toast and `did not load`, site, components page (L3–L6); `core/arrival.ts`, `ui/Picture/`, prod `src/`, old kit untouched.

### Delta / Risk

- Success: waiting places flat in their tone with chrome drawn; arrival fades 240 ms; a waiting photo pans. No scrollport change.
- Risk: a slot briefly holds two `<img>` (the under picture).
