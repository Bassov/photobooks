## Proposal

Task: relink-lasts-after-reload — Photos relinked from another folder are still there after a reload (scope / Done when / Browser: `.cache/agent/task.md`).

### Scope out

- Copying photos into the library; per-row Locate… of the old dialog (a single file has no folder to remember).
- Naming a withheld relink folder in the Allow access control (the control keeps the photo folder's name); dropping handles no photo uses any more.

### Delta / Risk

- `editor-shell`: a book keeps one photo folder plus the folders it was relinked from; one Allow access asks Chrome once for each withheld folder.
- Risk: Chrome may want a fresh click for the second native prompt, and headless tests cannot show native prompts. If that happens, the folder stays withheld (not missing). The final report then says that a second click is needed, so it can get a design. A second click is not shipped as designed.
