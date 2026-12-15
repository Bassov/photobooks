import { type ReactNode, useEffect, useRef } from 'react'
import { SettingsScreen } from './SettingsScreen'
import { close, useSettings } from './settingsStore'
import './settings.css'

/** The standing screen's "…" button: where the focus goes when Settings closes. */
const MORE = 'header button[aria-label="More"]'

export interface SettingsLayerProps {
  /** The session's surface: from the editor Back reads `book`; `unsupported` closes Settings. */
  surface: string
  /** The standing screen. */
  children: ReactNode
}

/** Settings over the standing screen (Designer Spec rd-prod-w7 §2 R3): the screen stays mounted, `inert` and
 *  hidden, so Back returns to exactly what was left; closed, the focus goes to its "…" button. */
export function SettingsLayer({ surface, children }: SettingsLayerProps) {
  const settings = useSettings()
  const under = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(false)
  const shown = settings.open && surface !== 'unsupported'

  useEffect(() => {
    if (settings.open && surface === 'unsupported') close()
  }, [settings.open, surface])

  useEffect(() => {
    if (wasOpen.current && !shown) {
      under.current?.querySelector<HTMLElement>(MORE)?.focus()
    }
    wasOpen.current = shown
  }, [shown])

  // a folder changed from a book leaves the book (today's rule): Back then leads to the books
  const back = surface === 'editor' ? settings.back : 'books'
  return (
    <>
      <div className="po-settings-under" ref={under} inert={shown}>
        {children}
      </div>
      {shown ? <SettingsScreen section={settings.section} back={back} /> : null}
    </>
  )
}
