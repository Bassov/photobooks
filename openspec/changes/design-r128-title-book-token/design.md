## Decisions

1. `resolveTemplate` fills `bookTitle` with `book.title ?? ''` in all three branches (no anchor, empty or missing anchor photo, photo): never `—`, never the photo's title. `{title}` is untouched.
2. `PART_TAGS.Title` becomes `{bookTitle}`; the field's tag regex takes `bookTitle` instead of `title`, so a template's `{title}` stays plain words in the field and is written back unchanged (an edit never turns old text into the book's title).
3. A master's text whose template is a lone `{title}` or `{bookTitle}` is a running head (`changes.ts`, `itemsModel.ts`).

## Touch-set & Test Plan

| Path                                                |
| --------------------------------------------------- |
| `src/core/text/resolveText.ts`                      |
| `src/core/text/resolveText.test.ts`                 |
| `src/core/schema.ts`                                |
| `src/polka/editor/design/text/textModel.ts`         |
| `src/polka/editor/design/text/textModel.test.ts`    |
| `src/polka/editor/design/text/TextPanel.test.tsx`   |
| `src/polka/editor/masters/items/changes.ts`         |
| `src/polka/editor/masters/items/changes.test.ts`    |
| `src/polka/editor/masters/items/itemsModel.ts`      |
| `src/polka/editor/masters/items/itemsModel.test.ts` |
| `e2e/polka-design-text-panel.spec.ts`               |

- Unit: `{bookTitle}` → book title with a named photo, with none, with a missing photo; `{title}` cases unchanged. textModel: `Title` ⇄ `{bookTitle}`, `{title}` stays literal. Masters: lone `{bookTitle}` is a running head.
- e2e: painter fixture with captions (photo meta titles), text frame named to a photo, insert `Title` from the panel → page reads the book's title, not `Photo …`; field shows the `Title` chip.
