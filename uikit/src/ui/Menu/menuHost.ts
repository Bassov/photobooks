import { createContext, useContext, useLayoutEffect } from "react"

/** A part that holds menus hears when one is open: the whole book's cell stands as under the pointer while its
 *  spread's "…" or master's tag is (`data-menu`, FlatplanCell.css). React state, not `:has([aria-expanded])`: a
 *  `:has()` under `:not()` made Chrome restyle the whole book on every paper a scroll mounted (flaky-master-tags-t9:
 *  ~1600 elements a row, long frames over 120 pages in Design). Called on open, it returns the call for the close. */
export const MenuHostContext = createContext<(() => () => void) | null>(null)

/** Tells the host around (if any) that this menu is open, from the commit that opens it to the one that closes it. */
export function useMenuHost(open: boolean) {
  const opened = useContext(MenuHostContext)
  useLayoutEffect(() => {
    if (!open || !opened) return
    return opened()
  }, [open, opened])
}
