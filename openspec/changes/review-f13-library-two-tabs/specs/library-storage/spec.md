## ADDED Requirements

### Requirement: Library writes from two tabs keep both

A write of `library.json` SHALL apply its change (add, replace or remove one entry, set one field) to the file as read inside the write, and the FSA adapter MUST run that read-modify-write under one cross-tab lock per library folder, so a change saved in one tab never removes one saved in another tab on the same library. After a write, the other tabs on that library SHALL show the stored templates, print profiles and site settings without a reload.

#### Scenario: Two tabs save a template each

- **WHEN** tab 1 (book A) saves template "T1" and then tab 2 (book B, same library) saves "T2"
- **THEN** `library.json` holds both, tab 1 lists both without a reload, and both survive a reload
