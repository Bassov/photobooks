---
name: react-perf-spa
description: >-
  SPA React performance for Photobooks — bundle size, re-renders, event-handler
  logic, Web Workers. Use when optimizing Vite+React performance, LoAF, or
  reviewing expensive UI work. Not for Next.js SSR/RSC or server caches.
---

# React performance (SPA)

## Critical

- **No waterfalls in UI**: do not chain awaits that could start together when loading local files or worker jobs.
- **Bundle**: avoid barrel re-exports that pull unused modules; prefer direct imports for heavy libs.
- **Lazy**: route- or feature-level `React.lazy` + `Suspense` when a capability is large.

## Re-renders

- Put interaction logic in event handlers, not in render-time sync work.
- Do not add `useMemo` / `useCallback` / `memo` by default; React Compiler is enabled (`oxc-transform-react` via `@vitejs/plugin-react` `compiler: true`).
- Prefer derived state during render over effect mirrors.

## Assets

- Object URLs: revoke when discarded; do not keep unbounded blob URL maps.
- Prefer transferring `ArrayBuffer` to workers over cloning large buffers.
