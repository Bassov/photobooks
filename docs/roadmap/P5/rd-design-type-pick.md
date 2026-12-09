# rd-design-type-pick

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-type-pick
Status: done

## Scope

Redesign stage `rd-design`, item D29 (Designer Specs `rd-design-2` 1.4 and `rd-design-2-1` 1.4, 1.5, §2 TX14–TX16, §3,
§6 D29; `rd-design-2-1` wins where they differ). Kit only, new tree (`uikit/next/`); builds on D28's pick model.

- [ ] The pointer on a typed-in text frame: a drag from the words picks to the pointer (the table holds the pointer, no
      marquee, no hover line on frames passed over; above the lines → the text's start, under them → its end); a double
      click picks a word (a part whole; on a space or a mark the caret only); a triple click the paragraph (a Title's
      whole text); Shift click picks from the caret (`caretAt.ts` `letterAt`, `placeAt`; `DesignTable` `onText` with
      the click count; `useTyping.click`).
- [ ] The keys: Shift Home / End keep the pick's start; Ctrl/⌘ A, C, X, V on the words, kept in the kit page's memory
      (`typing.ts` `clipped`, `kept`).
- [ ] `Insert` over a pick puts the part in place of the picked words (`demo/FramePanel.tsx`).
- [ ] Callers: `DesignDemo` and `MasterSurface` pass the drag's `picking` to `hover`; cover and book cells take no typing.
- [ ] `e2e/kit-next-design-type-pick.spec.ts` pins `rd-design-2-1` §3's D29 list; D26/D27/D28 specs and
      `kit-next-design-text.spec.ts` stay green.
- **Browser check:** 1440 × 900, `#/full/text-frames` TX01, TX11, TX14's frame typed in: a drag from `break` to
  `Waimea` grounds `break at` and `Waimea`, a double click grounds `February`, Ctrl A grounds the small frame's line.
