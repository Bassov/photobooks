## Implementation

- [ ] 1. Book store: a pool channel (`subscribeBookPool`) hears every publish; during a read the general listeners catch up at most every 500 ms.
- [ ] 2. Book store: after the first screen of a read (100 photos), the store flushes on a 250 ms beat, takes all pending ids and meta, and merges waiting asset patches into that beat.
- [ ] 3. `getAssetTimeMs` caches the parsed time per asset record.
- [ ] 4. `useCalm`: a read's tray inputs (book, sizes, read and check counts) reach the tray in one shared transition per beat. Edits outside a read and a run's start go at once.
- [ ] 5. `useRemove` keeps its `leaving` ids' identity, so the tray's row cache stays.

## Manual test scenarios

1. With 1,000 photos, during the read: place a photo, undo, scroll the strip, turn to Design and back. Tiles keep arriving, the count only rises, undo leaves the arriving photos alone.
