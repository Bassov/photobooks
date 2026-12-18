import { useEffect } from 'react'
import { LayoutsSheet } from '../../kitBook'
import { useView } from '../state/view'
import { closeSheet, toggleSheet, useSheet, useSheetOpen } from './useSheet'

/** The bar's words of the button that opens the sheet (the kit `SpreadBar`). */
const ALL_LAYOUTS = 'All layouts'

function isAllLayouts(el: Element | null): el is HTMLElement {
  return el instanceof HTMLElement && el.textContent.trim() === ALL_LAYOUTS
}

/** The bar's `All layouts` button `target` is in, or null. */
function allLayoutsOf(target: EventTarget | null): HTMLElement | null {
  const button =
    target instanceof Element ? target.closest('.pk-spreadbar button') : null
  return isAllLayouts(button) ? button : null
}

function allLayoutsButtons(): HTMLElement[] {
  return [
    ...document.querySelectorAll<HTMLElement>('.pk-spreadbar button'),
  ].filter(isAllLayouts)
}

/**
 * The bar's `All layouts` opens and closes the sheet, pressed while it is open. `SpreadHost` passes no
 * `onAllLayouts` to the kit `SpreadBar` yet (off this item's lane), so the press is heard on the document (the kit's
 * `SheetDemo` listens on the button the same way): a click, or Enter / Space (React Aria's button keeps the keys from clicking).
 */
function useAllLayouts(open: boolean, spreadId: string | null): void {
  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (allLayoutsOf(e.target) !== null) toggleSheet()
    }
    const key = (e: KeyboardEvent) => {
      if (
        (e.key === 'Enter' || e.key === ' ') &&
        allLayoutsOf(e.target) !== null
      )
        toggleSheet()
    }
    // capture: React Aria's press stops the events at React's root, under the document
    document.addEventListener('click', click, true)
    document.addEventListener('keyup', key, true)
    return () => {
      document.removeEventListener('click', click, true)
      document.removeEventListener('keyup', key, true)
    }
  }, [])

  useEffect(() => {
    const mark = () => {
      for (const button of allLayoutsButtons())
        button.setAttribute('aria-pressed', String(open))
    }
    mark()
    // a turned spread's bar comes a render after the turn (its table is found in a layout effect)
    const frame = requestAnimationFrame(mark)
    return () => {
      cancelAnimationFrame(frame)
    }
  }, [open, spreadId])
}

/** The sheet's close button (and Esc) gives the focus back to the button that opened it. */
function close(): void {
  closeSheet()
  allLayoutsButtons()[0]?.focus()
}

/** A field, a menu or a dialog (a template's name, its menu) keeps its own Esc. */
function ownsEsc(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest(
      'input, textarea, select, [role="menu"], [role="dialog"]',
    ) !== null
  )
}

/**
 * M300: Esc with the sheet up closes the sheet only, the focus on `All layouts`, and the spread stays. Heard on the
 * document in the capture phase, so before Arrange's keys (`usePick`, on the window: Replace, Caption, the picked
 * photo, then back to the whole book); a carried photo's Esc (the window's capture) still comes first.
 */
function useEscCloses(on: boolean): void {
  useEffect(() => {
    if (!on) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || ownsEsc(e.target)) return
      e.preventDefault()
      e.stopPropagation()
      close()
    }
    document.addEventListener('keydown', key, true)
    return () => {
      document.removeEventListener('keydown', key, true)
    }
  }, [on])
}

function Open({ spreadId }: { spreadId: string }) {
  const sheet = useSheet(spreadId)
  return sheet === null ? null : <LayoutsSheet sheet={{ ...sheet, close }} />
}

/**
 * The Layouts sheet beside the table in Arrange (Spec rd-prod-w2 §10 P15c, UI ref "03"): the kit's `LayoutsSheet`
 * over the open spread, opened by the bar's `All layouts`, closed by it, its close button, Esc or leaving the
 * spread. The pager's turn (rd-prod-w2-2 §5) keeps it open with its tab and chip (`useSheet`'s store) and draws the
 * new spread's sheet at once: keyed by the spread, the list starts at its top, a template's menu is closed and a
 * layout under the pointer is dropped.
 */
export function SheetHost() {
  const { view, spreadId } = useView()
  const open = useSheetOpen()
  const on = open && view === 'spread' && spreadId !== null
  useAllLayouts(on, spreadId)
  useEscCloses(on)
  // M300: a spread left (the whole book, the cover) closes the sheet: the next spread opens without it
  useEffect(() => {
    if (view !== 'spread') closeSheet()
  }, [view])
  return on ? <Open key={spreadId} spreadId={spreadId} /> : null
}
