# rd-foundation-feedback

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-feedback
Status: done

## Scope

Redesign program stage `rd-foundation`, item F6 (Owner 2026-12-05): the Feedback components and cards of the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-foundation` (4.5) and `rd-foundation-1` (4.3, 4.4), the Designer specs `rd-foundation` (sections 3, 4, 5, 7) and `rd-foundation-1` (the F6 lines: the action under the pointer, `ToastRegion` of three with keys, the card "Toasts, several at once"). Owner decisions D8 (no interface size) and D10.

- [ ] Components, each in `uikit/next/src/ui/<Name>/` with the `pk-` prefix and React Aria behaviour: `ProgressRow` (`state="run"|"wait"|"done"|"fail"`, the busy line beside it, F2's `Spinner`), `Toast`, `ToastRegion` (at most three stand, a fourth waits; the same key adds no row; a second Undo takes the first one's place; pointer or focus in the column stops the clocks; `--pk-toast-bottom` default 26px; a landmark reached with F6), `StatusLine` (with its action), `Disclosure`, `Section`, `Badge` (`mark`, `quiet`, `outlined`)
- [ ] Cards, one file each: Progress, Toast and status line, Disclosure, Badges, and "Toasts, several at once" (no side row, after Photo tiles), every state of the spec's rows on its card with `data-force`
- [ ] `e2e/kit-next-feedback.spec.ts`: computed values of every component at rest and in the real state equal the spec; forced specimens equal the real hover and focus; toast and status-line action underline 2 px on hover, toast action ring yellow; four toasts in a row: three stand, the fourth after the first leaves; gaps 8; the lowest 26 px up; hover stops the clock; the same key adds no row; a second Undo replaces the first; Disclosure and Section toggle with Enter and Space; matrix columns at 1440, 1280, 1024; cards one column at 1024; no page-level sideways scroll at 1440×900, 1280×800, 1024×768
- **Browser check:** `/uikit/next/#/components/progress` at 1440 and 1024: the four Feedback cards and "Toasts, several at once"; its buttons put toasts in the window (three stand, the fourth waits, Undo replaces Undo), F6 reaches the toast's action
- **Done when:** `e2e/kit-next-feedback.spec.ts` and `e2e/kit-next-tree.spec.ts` green, `e2e/kit-next-buttons.spec.ts` green once its card-list pins are scoped (#758), `pnpm uikit:build && pnpm uikit:qa:quick` green, `uikit/src/**` and `uikit/scripts/qa.mjs` untouched, no Tailwind / cva / lucide in the new tree
