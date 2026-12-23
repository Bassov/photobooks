/** Two of a Book settings group's props that draw the same: the book the same but for its page numbers (only Page
 *  numbers reads them), each other prop the same, the shops and the Pages range the same by content (a host makes
 *  them anew from each book). Size, Pages and Print are memoised on it. */
export function sameButNumbers(a: object, b: object): boolean {
  const pa = a as Record<string, unknown>
  const pb = b as Record<string, unknown>
  const keys = Object.keys(pa)
  return (
    keys.length === Object.keys(pb).length &&
    keys.every((k) => {
      if (k === "value") return sameBookButNumbers(pa[k] as object, pb[k] as object)
      if (k === "shops" || k === "pages") return JSON.stringify(pa[k]) === JSON.stringify(pb[k])
      return Object.is(pa[k], pb[k])
    })
  )
}

function sameBookButNumbers(a: object, b: object): boolean {
  const va = a as Record<string, unknown>
  const vb = b as Record<string, unknown>
  const keys = Object.keys(va)
  return (
    keys.length === Object.keys(vb).length && keys.every((f) => f === "numbers" || Object.is(va[f], vb[f]))
  )
}
