import { noteFilmstripScroll } from '../../../editor/thumbCache'

/** While the tray's strip scrolls, the thumb pipeline keeps quiet as it does for the old filmstrip
 *  (`noteFilmstripScroll`): off-screen thumb publishes wait, the warm lane runs one job, background decodes pause.
 *  The strip is the kit's, so its scroll (which does not bubble) is caught on the document. Returns the remover. */
export function noteStripScrolls(): () => void {
  const onScroll = (e: Event) => {
    if (
      e.target instanceof Element &&
      e.target.classList.contains('pk-tray-strip')
    )
      noteFilmstripScroll()
  }
  document.addEventListener('scroll', onScroll, {
    capture: true,
    passive: true,
  })
  return () => {
    document.removeEventListener('scroll', onScroll, { capture: true })
  }
}
