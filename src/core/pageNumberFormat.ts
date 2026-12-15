import type { Book, PageNumberFormat, PageNumbering } from './schema'

/*
 * A leaf (schema types only): the text path (`{page}`) reads the numbering
 * without importing `pageNumbers.ts`, which imports `parentSpreads.ts`.
 * Tables are built per call (like the schema's `atParseTime`) so their
 * mutants are reachable by per-test mutant switching.
 */

/** The book's numbering; absent → start 1, decimal, page 1 numbered. */
export function pageNumberingOf(book: Book): PageNumbering {
  return book.pageNumbering ?? { start: 1, skipFirst: false, format: 'decimal' }
}

function toRoman(n: number): string {
  const table: readonly (readonly [number, string])[] = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ]
  let rest = n
  let out = ''
  for (const [value, digits] of table) {
    while (rest >= value) {
      out += digits
      rest -= value
    }
  }
  return out
}

/** Folio text of number `n`; roman has no zero (→ `undefined`). */
export function formatPageNumber(
  n: number,
  format: PageNumberFormat,
): string | undefined {
  if (format === 'decimal') {
    return String(n)
  }
  if (n < 1) {
    return undefined
  }
  const roman = toRoman(n)
  return format === 'lower-roman' ? roman.toLowerCase() : roman
}

/** Text physical page `page` (1-based) prints as its number in the book's format. */
export function pageNumberText(book: Book, page: number): string | undefined {
  const { start, format } = pageNumberingOf(book)
  return formatPageNumber(start + page - 1, format)
}
