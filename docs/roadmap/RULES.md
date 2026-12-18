# Roadmap process

The plan is the index `docs/roadmap.md` plus one file per item under `docs/roadmap/`. Together they are the single source of truth for what gets built and in which order; issues, proposals and review notes are inputs until they land there. Agents read and change them only through the CLI (`pnpm roadmap` from `@albasov/ts-agent-rig`; agent usage: skill `roadmap`). `pnpm roadmap check` validates the layout (each item file's Title and Tag must match its index line; there is no retitle command, so the owner edits both) and runs inside `pnpm check:integrity` (C1; not in check:fast).

## Layout

- `docs/roadmap.md`: header, `## Order`, one block per active milestone (`## <ID> — <title>`, goal / review-cut lines, one line per item), and `## Deferred (not scheduled)`. One line per item: `- [ ] [tag] [slug](roadmap/<M>/<slug>.md) — title`. Index order is priority. There is no `## Archive` section.
- `docs/roadmap/<M>/<slug>.md`: the item: slug heading, Tag, Milestone, Title, then its scope (nested checkboxes, **Done when:**, **Perf:**, **Browser check:**, **UI kit:** / **UI ref:** lines). `INTRO.md` holds longer milestone notes.
- Finished milestones are **retired** with `pnpm roadmap archive <M>` (drops the milestone block and deletes `docs/roadmap/<M>/`; git history is SoT). `docs/roadmap/DEFERRED.md`: ideas that are not scheduled.

## Items

- Each item is **one OpenSpec change = one agent iteration = one PR**; the slug is the change name. Its nested checkboxes are the scope of that change and are ticked in the item file during apply. Do not pull scope from later items.
- Tags:
  - **[prep]**: groundwork with no new user-facing UI (pure modules, adapters, workers), verified by tests. Its **Done when:** line is the success criteria.
  - **[feature]**: a visible change on the Cloudflare preview URL. The **Browser check:** line describes what to verify.
  - **[lite]**: fast-track for a small item (~200 changed lines) with no new domain behavior (UI chrome, look parity, a fix whose contract is already in a spec); needs a concrete **Done when:** and, for UI, **Browser check:** and **UI kit:** lines. Track, escalation and lite-by-default: `docs/agent-loop.md` Stage 1.
  - **[contingency]**: a fallback for a gate owned by a named item, done only if that gate fails. When the gate-owning change is archived with the gate green, close it in the same PR as not needed: `pnpm roadmap done <slug> --note "not needed (gate passed in \`<name>\`)"`.
- **(Security Review: …)** after the title: the change needs a Security Review before archive.
- **60 fps is part of done.** Every `[feature]` ships a perf scenario for the interaction it adds (gates in `docs/future-architecture.md`, "Performance model"); a regression blocks the PR. **Perf:** lines name the techniques the change must use. The Browser check includes watching the interaction for stutter (DevTools Performance panel, frame rendering stats). For features with an in-app scrollport, it also verifies no page-level H/V scroll; the named region is the scrollport (Playwright: `assertDocumentFitsViewport`).
- **One visual language.** From M2.5 on, UI work uses the tokens and primitives in `docs/design-old.md` (`src/ui/`, the product until phase P); a change that needs a new token, primitive or state adds it to the design reference and the `?specimen` page in the same change. Book content (paper, frame styles, captions) takes its colors and fonts from the document, never from the UI theme.
- **UI kit (required for `[feature]`).** Every new `[feature]` item must carry a `**UI kit:**` line in Scope naming the concrete kit pages / components / scenarios the UI must follow: real `uikit/` paths that exist in the repo (for example `uikit/src/features/<x>.tsx`, `uikit/src/components/<y>.tsx`) plus the kit route in the README form (`UI ref: uikit#/feature/<slug>`), and a few words on which part applies. Partial match: list what matches and say what is missing (`partial: <missing part>`). No fitting kit part: `- **UI kit:** none (no matching component)`. Never invent a path, route or component. Place the bullet before `**Size:**` when present, else before `**Source:**`, else as the last Scope line. An optional `**UI ref:**` shorthand may still name the primary kit screen; the kit remains the reference for layout, states and copy, and the item's Browser check stays the acceptance test. The item's `**Kit components:**` / `**Demo:**` / `**Musts:**` / `**Hard nos:**` / `**Tokens:**` / `**Test:**` (optional `**Depends:**`) fields are the UI source of truth (real kit exports only); ask Designer only when a kit path is missing or wrong, or a visual conflict needs a call.

## Order, milestones, closing

- Items run in index order; `pnpm roadmap next` returns the first open item, skipping `[contingency]` items and slugs with an open PR.
- Milestones are review cuts. Milestone `archive <M>` (retire) lands through a small docs PR by the owner at the review cut (`main` is protected; no direct pushes); `check` warns about a fully-done milestone until then. Milestone IDs are stable labels referenced from docs and specs, so inserted milestones take fractional numbers (M2.1, M2.2, M2.5, M4.5) and a moved milestone keeps its number (M7 runs before M6).
- Item PRs never touch `docs/roadmap.md`: the item PR writes `Status: done` in its item file only (`pnpm roadmap done <slug>` after the OpenSpec archive, `--note` says how it closed; `next` / `check` read it there). `check` warns `sync:` until the owner runs `sync` / `archive <M>` on `main`. Any open item can run out of order (`/next-roadmap-item <slug>`), one worktree per agent.
- Reprioritizing is the owner's call: `pnpm roadmap move`. Deferred ideas are scheduled with `pnpm roadmap add`. Two parallel branches that `add` after the same item can conflict on the index: re-run `add` on a clean index after merge, do not hand-merge.

## Change size

Every item fits one agent apply context and one PR of about 1000 changed lines (prefer ≤1500); this is the SoT for the line counts and the subsystem definition (`openspec/config.yaml` `rules.proposal` has the one-subsystem and 8-task limits). Size is **advisory** (size checks only warn); prefer splitting oversized plans before apply.

**The roadmap grows in place.** Overflow past the size guidance, and deferred blocking (critical/high) review findings, become new items right after the current one: `pnpm roadmap add <kebab-slug> --after <current> --tag prep|feature --title "…"` (same milestone, short scope, a **Done when:** line for a `[prep]`), never vague follow-ups.

- A **subsystem** has its own lifecycle or contract: a worker or worker pool, a store, a painter or render layer, a storage or cache adapter, a new dependency, a new Vite entry, a schema version bump, a new top-level UI region (screen, panel, overlay layer); a dependency or worker that exists only for the item's one subsystem counts with it. Not a subsystem: new job types on the existing worker pool, ops / selectors / slices on an existing store, wiring existing subsystems into UI, the change's own perf scenario.

Slicing rules when adding or splitting items:

1. A `[feature]` adds at most one subsystem. If it needs both new non-UI infrastructure and a new UI region, the infrastructure is a preceding `[prep]`.
2. A book schema version bump is its own `[prep]`; pure functions over the new fields may ride along.
3. A gate fallback with its own scope (another painter path, streaming output) is a `[contingency]` item. A stop-and-re-plan condition or an in-place implementation choice (for example, "move serialization to the worker if over budget") stays inline.
4. Each split `[feature]` keeps its own **Browser check:** line, and a **Perf:** line with a scenario when it adds an interaction or background work the editor must stay smooth during.
5. Split only for a new subsystem or the task limit; small adjacent work stays merged.
6. The item that owns a gate referenced in `docs/future-architecture.md` keeps its slug.

## Agent apply hygiene

- A failure is **out of scope** only when the same test also fails or flakes on unmodified `origin/main`; one that fails only with this change (touch-set or not) is fixed in this PR. Out-of-scope failures go to `pnpm roadmap add <slug> --after <current>` (a flake: a bug issue), not into this PR, and never make a red PR mergeable (CI fix loop: `pnpm agent ci-brief`). Pre-push scopes unit tests to the diff: report a failing test file outside the diff in the PR body.
