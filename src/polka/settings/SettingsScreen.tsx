import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { suspendEditorKeys } from '../../editor/editorKeysGate'
import { ToastQueue, ToastRegion } from '../kit'
import {
  BAR,
  LEAD,
  PICK,
  type Section,
  SectionList,
  SectionSelect,
  SettingsBar,
  SettingsPage,
} from '../kitSettings'
import { listedSections, shownSection, SLOTS } from './sections'
import {
  hushUnder,
  type SettingsHost,
  SettingsHostContext,
} from './settingsHost'
import { close, pick, type SettingsBack } from './settingsStore'
import './settings.css'

/** A layer or a field holds the key: Esc is theirs. */
function escIsTaken(event: KeyboardEvent): boolean {
  if (event.defaultPrevented) return true
  const target = event.target
  if (
    target instanceof HTMLElement &&
    target.closest('input, textarea, select, [contenteditable="true"]')
  ) {
    return true
  }
  // a layer of the screen under (inert) does not count
  return [
    ...document.querySelectorAll(
      '[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]',
    ),
  ].some((layer) => layer.closest('[inert]') === null)
}

export interface SettingsScreenProps {
  section: Section
  back: SettingsBack
}

/** The Settings screen (Designer Spec rd-prod-w7 §5, kit `site-settings`): the kit's bar, its page with the list
 *  (or, under 720, the `Section` select) and the section's column; its own toast region and the holder its
 *  questions stand in. Back and Esc close. */
export function SettingsScreen({ section, back }: SettingsScreenProps) {
  const listed = listedSections()
  const shown = shownSection(section, listed)
  const Column = SLOTS[shown]
  const [toasts] = useState(() => new ToastQueue())
  const [ask, setAsk] = useState<HTMLElement | null>(null)
  const host = useMemo<SettingsHost>(() => ({ toasts, ask }), [toasts, ask])

  // M341: the toasts of the screen under leave before Settings' first paint and stay away while it is open
  useLayoutEffect(() => hushUnder(), [])
  // the editor under Settings hears none of its keys (Delete, ⇧], Ctrl Z, …): Settings' own Esc and Ctrl S still do
  useLayoutEffect(suspendEditorKeys, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || escIsTaken(event)) return
      event.preventDefault()
      close()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  const sections = { sections: listed, current: shown, onPick: pick }
  return (
    <SettingsHostContext.Provider value={host}>
      <div className="po-settings">
        <SettingsBar back={back} title={BAR.title} onBack={close} />
        <SettingsPage
          nav={<SectionList {...sections} />}
          pick={<SectionSelect {...sections} label={PICK.label} />}
          title={shown}
          lead={LEAD[shown] ?? ''}
        >
          {Column ? <Column /> : null}
        </SettingsPage>
        <div className="pk-start po-settings-ask" ref={setAsk} />
        <ToastRegion queue={toasts} />
      </div>
    </SettingsHostContext.Provider>
  )
}
