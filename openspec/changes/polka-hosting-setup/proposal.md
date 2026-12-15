## Proposal

Roadmap: `docs/roadmap/P5/polka-hosting-setup.md`; UI ref `uikit#/feature/settings-hosting-setup`.

### Scope out

- Old `HostingSetup.tsx` / `HostingSection.tsx` and their e2e (until P51); `src/editor/hosting/**` called only.
- Interface size (D8); rows that open Settings (P43c).

### Delta / Risk

- Security: the setup token is read once at `Continue`, emptied, never stored or in the DOM as a value (kit unit + e2e pin).
- e2e: empty step 1, happy run to the kept key, stops / failed row / leave-and-return; no page scroll, only the Settings scrollport.
