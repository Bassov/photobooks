# Review checklist

Single review checklist for Photobooks agents and reviewers; cite row ids, do not restate prose. Implementation reviewer: answer each row `pass` / `n.a.` / `fail` with `file:line`.

- `scope`: change stays in declared touch-set / capability (same-capability helper/test extracts OK)
- `size`: advisory `diff-size` check (warns past ~1000 / 1500 changed lines, never fails)
- `gates`: gate values only get stricter vs `origin/main` (pr-policy ratchet)
- `exclusions`: no new unauthorized coverage/mutation exclusions of production code
- `disables`: Stryker disables within budget, no file-wide or illegal forms (pr-policy ratchet; `quality:self-check` scans the local report)
- `tests-first`: failing tests or scenarios before production code where the change claims behavior; the test data holds at least one item the change must leave alone (e.g. a photo that is not missing), and the test does not write the field the code under test should produce
- `evidence`: ticked `tasks.md` boxes name a test (`file::title`), link, or commit SHA
- `follow-ups`: deferred blocking findings and out-of-scope work listed under `Follow-ups` in the PR body
- `english`: repository English (code, commits, OpenSpec); no non-English in committed product paths
- `pictures`: a new or changed stored screen picture (`e2e/*-snapshots/*.png`) only in a PR whose task means that screen change, its body showing before and after
- `real-input`: a module that reads external files/formats has a `test/fixtures/real/` capture that a test feeds through the same entry point the app uses (e.g. import, then paint), and the test checks the output (pixels, the written record), not a hand-set field or a copy of the table
