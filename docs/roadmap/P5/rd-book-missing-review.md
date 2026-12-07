# rd-book-missing-review

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-missing-review
Status: done

## Scope

Redesign program stage `rd-book`, item B14 (Owner 2026-12-05): the review of missing files in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-book` 4.8 (`02h`, `33` row 2) and the Designer spec `rd-book` (§3 `MissingReview`, `MissRow`, §5 MF02–MF05, §6 B14, §7 B14). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). The row's cross asks B15's `RemovePhotosDialog`. `pages/rd-book.ts` is not edited (its notes and scenario names are there; the feature is built through its glob).

- [ ] `book/MissingReview/`: the list popover (`LeftOutPopover`'s material and row classes), 344 wide, 10 px above the tray's `N missing` link, left edges together; title, help, a row a file, the foot (28 px command at the left, link at the right end); Looking: the foot holds the progress row in its wait form with `Stop` (drawn with `ProgressRow`'s classes: it has no wait form with a link and `ui/**` is out of lane); found: `k of N photos found`, its help, `Relink N photo(s)` and `Look in another folder…`
- [ ] `book/MissRow/`: name in Geist Mono 11.5, where it is (`pages 1–2`) 11.5 `--ink-2` at the right, the 22 × 22 cross 6 px after it; found: the 12 px tick and `Found in Oahu selects` 11.5 / 500 ink, no cross, padding-right 8
- [ ] `frame/Tray/Tray.tsx`: `missingReview`, `missingOpen`, `onMissingOpen`: the `N missing` link opens the review in its `DialogTrigger` (the link takes focus first, as `N not added` does); without them the link is as before
- [ ] `book/demo/useMissingReview.ts`, `BookDemo.tsx`: the toast's `Review` opens the review; `Look in another folder…` looks through `Oahu selects` (1.6 s) and finds the first file; `Check the folder again` reads the book's folder and finds nothing (a plain toast); `Stop`; Relink → plain toast `1 photo relinked`, the frame filled, one row left; the cross → B15's question, confirmed: the photo leaves the book and the tray; with none left the review and its link leave
- [ ] Focus (D10.11): the foot's command takes focus on open (Stop while looking, Relink once found); Tab walks the link, the crosses, the command; Esc and a click outside close it and focus goes back to the link
- [ ] Scenarios MF02 `Review`, MF03 `Looking in another folder` (holds), MF04 `One found`, MF05 `Relinked` (`book/scenarios/missing-files/02-review.ts`)
- [ ] `e2e/kit-next-book-missing-review.spec.ts`
- **Browser check:** `/uikit/next/#/full/missing-files?scenario=Review` at 1440 × 900: the review 344 × 190.14 at 228, 627 above `2 missing`; `?scenario=Book%20opens%2C%20two%20files%20gone`: `Review` in the toast opens it, `Look in another folder…` → Looking → `1 of 2 photos found` → `Relink 1 photo` → toast, one row left
- **Done when:** `e2e/kit-next-book-missing-review.spec.ts` green at 1440 × 900: MF02's box (344 × 190.14 at 228, 627; 10 px above the link, left edges together), title, help, rows (26 tall, the pages, the cross 6 px after), the foot (command 163 × 28, the link at the right end), painted (the popover's ground and on top); MF03's progress row and `Stop`; MF04's found row and `Relink 1 photo`; MF05's toast and one row; the review from the toast and from the link, the focus order and return, Relink, the cross with Cancel and confirm (≤ 0.5 px); the other `e2e/kit-next-book-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
