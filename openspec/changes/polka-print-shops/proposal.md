## Proposal

Roadmap: `docs/roadmap/P5/polka-print-shops.md` (scope / Done when). UI ref `uikit#/feature/settings-print-shops`;
Designer Spec rd-prod-w7 §6 P44a.

### Scope out

- The card (numbers, Rename, Delete, "…"), S3–S8, S10: P44b. S12: dropped (D8).
- Kit edits; the `ShopCard` door line (it fails the app's strict tsc: P44b's kit gap).

### Delta / Risk

- UI: empty (PS02 none line), happy (own shops listed, picked), interact (Duplicate, New print shop, For new
  books) pinned by e2e against the kit's scenarios; Settings' page scrolls as P43a left it (no new scrollport).
- Duplicate goes through `duplicatePrintProfile` then one rename save (kit `copyName`): two library writes.
