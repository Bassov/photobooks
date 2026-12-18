# design-r111-reading-name

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r111-reading-name
Status: done

## Scope

- [x] **M324** (Designer parity rd-prod-w2 p3): during the making the tray's `Reading photos <name> NN of 91` row never says a photo's id (`sample-01`) for the name. The tray read each name with `getAssetDisplayName`, which sees only the flushed session meta and falls back to the id, so a name still queued showed as the id for a frame or more. The tray's names now come from `trayFileName` (`src/polka/editor/tray/trayPhotos.ts`): the session name, queued or landed; before it, the last part of the asset's path; the id only with neither.
- **Browser check:** e2e `polka-sample-making.spec.ts` M324: a MutationObserver keeps every text of the row through a whole making; none has an id, and every text before `91 of 91` names a `.webp` file (at `91 of 91` there is no next file, and the kit's row has no name either).
