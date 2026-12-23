# Architecture

- Local-first: prefer on-device file APIs and client-side processing.
- Heavy work (image decode, render, imposition, later AVIF encode) MUST run in Web Workers (`createImageBitmap`, OffscreenCanvas) — never block the main thread.
- 60 fps is part of done: a feature ships a perf scenario for the interaction it adds (gates: `docs/future-architecture.md` "Performance model"); a regression blocks the PR.
- Organize features as `src/<capability>/`: pure domain functions testable without DOM + worker + thin UI; no god components — prefer composition.
