import { installThumbBackgroundWarm } from '../../../editor/thumbBackgroundWarm'
import { noteFilmstripScroll } from '../../../editor/thumbCache'

/**
 * While the tray's strip scrolls, the thumb pipeline keeps quiet as it does for the old filmstrip (no thumb
 * landings flushed mid-fling). Returns the remover.
 */
function noteStripScrolls(): () => void {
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

/** The tray's thumb lanes: the idle warm lane and the strip's scroll quiet. Returns the remover of both. */
export function trayThumbLanes(): () => void {
  // a photo the lane cannot read stays in the tray as the import left it (a gray tile, read again when shown)
  const offWarm = installThumbBackgroundWarm({ keepImportOnFailure: true })
  const offScroll = noteStripScrolls()
  return () => {
    offWarm()
    offScroll()
  }
}
