# rd-kit-not-built-fixture

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-kit-not-built-fixture
Status: done

## Scope

- [x] The new kit's not-built view (head, reference, Copy, "Not built yet", the Stage line, All screens, no Notes, full
      view) keeps an e2e check that does not depend on a real feature still being unbuilt: a hidden, not-built sample
      feature `kit-sample-unbuilt` on the hidden kit-sample screen (never on the index, counted or paged).
- [x] `kit-next-index`: no "some feature is not built" assertion; every row's data-built still matches its own page.
- **Browser check:** `pnpm test:e2e:quiet e2e/kit-next-pages.spec.ts e2e/kit-next-index.spec.ts` green.
