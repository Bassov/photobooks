# Architecture

- Local-first: prefer on-device file APIs and client-side processing.
- Heavy work (image decode, render, imposition, later AVIF encode) MUST run in Web Workers (`createImageBitmap`, OffscreenCanvas) — never block the main thread.
- Organize features as `src/<capability>/`: pure domain functions testable without DOM + worker + thin UI; no god components — prefer composition.
