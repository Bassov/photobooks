## Proposal

Roadmap: `docs/roadmap/P5/polka-cover-pdf.md` (scope / Done when). Spec: rd-prod-w5 §4 P35p, R2, R4.

### Scope out

- The cover screen (P35b) and its parity test.
- Photo tone sampling: `photo`'s title stays white over a photo.
- `coverDesign.ts` / `coverTone.ts` (read only).

### Delta / Risk

- `print-dialog` "Cover PDF page" gains the designed front; no `design` keeps main's bytes (R4).
- Security (export): no new input, font file, URL, blob or worker; the same book state and embed path.
