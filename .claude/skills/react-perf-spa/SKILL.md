---
name: react-perf-spa
description: 'SPA React performance for Photobooks — bundle size, re-renders, event-handler logic, Web Workers. Use when optimizing Vite+React performance, LoAF, or reviewing expensive UI work. Not for Next.js SSR/RSC or server caches.'
---

# React performance (SPA)

- **No waterfalls in UI**: do not chain awaits that could start together when loading local files or worker jobs.
- **Bundle**: no barrel re-exports that pull unused modules; direct imports for heavy libs; route- or feature-level `React.lazy` + `Suspense` when a capability is large.
- **Re-renders**: interaction logic in event handlers, not render-time sync work; derive state during render, no effect mirrors.
- No `useMemo` / `useCallback` / `memo` by default: React Compiler is on.
- **Assets**: revoke object URLs when discarded (no unbounded blob URL maps); transfer `ArrayBuffer` to workers instead of cloning large buffers.
