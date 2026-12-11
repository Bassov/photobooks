# demo-dark-paper-type

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-dark-paper-type
Status: done

## Scope

- [ ] In the new kit's `#/demo` Design a dark spread `Background` (Charcoal, Black) turns the paper's type light by the cover's tone rule (rd-cover-2, `cover/demo/tone.ts`: ink while it holds 3 : 1 against the ground, else the light colour): the title and body text frames in the light colour, running heads, page numbers and captions a step back; a light Background (Cream, Light grey, Grey) or none keeps the kit's ink. `book/SpreadPaper/paperTone.ts` gives the CSS variables, `SpreadPaper.css` reads them (old colours as fallbacks), `DesignDemo` sets them beside `--page`. Unit test: `uikit/next/src/book/SpreadPaper/paperTone.test.ts`.
- **Browser check:** `e2e/kit-next-demo-fix-dark-paper-type.spec.ts` at 1440×900: after Charcoal (and Black) the title, a running head and a page number each hold ≥ 3 : 1 against the paper, painted (clipped screenshot vs a bare paper spot) and computed; after Cream they are ink again.
