import type { LayoutSlotPct, SavedTemplate } from '../core'
import { parseLegacySavedTemplates } from '../project/libraryDocument'
import { setEditorStatus } from './editorStatus'
import { createLibraryFieldStore } from './libraryFieldStore'

/** Kit "My templates" entry: `{ id, name, pages, slots }` (see core). */
export type { SavedTemplate } from '../core'

/** Where templates lived before `library.json` (one list per browser profile). */
const LEGACY_KEY = 'photobooks.templates.v1'

function readLegacyTemplates(): SavedTemplate[] {
  try {
    // A missing key parses as `null`: nothing to import.
    const raw = window.localStorage.getItem(LEGACY_KEY)
    return parseLegacySavedTemplates(JSON.parse(String(raw)))
  } catch {
    return []
  }
}

function removeLegacyTemplates(): void {
  try {
    window.localStorage.removeItem(LEGACY_KEY)
  } catch {
    // Blocked storage: the next empty library imports the list again.
  }
}

const EMPTY: readonly SavedTemplate[] = []

const store = createLibraryFieldStore<readonly SavedTemplate[]>({
  empty: EMPTY,
  load(meta) {
    const stored = meta.templates ?? []
    const legacy = stored.length === 0 ? readLegacyTemplates() : []
    return {
      value: legacy.length > 0 ? legacy : stored,
      rewrite: legacy.length > 0,
      // One-time import: the key goes only once library.json holds the list.
      onWritten: legacy.length > 0 ? removeLegacyTemplates : undefined,
    }
  },
  store: (meta, templates) => ({ ...meta, templates }),
  /** Designer spec `user-templates` UT3: the list stays in memory for the session. */
  writeFailedStatus: "Couldn't save My templates to the library folder",
  seed: () => {
    seedSavedTemplatesFromQuery()
  },
  seedOnFirstRead: true,
})

/** Binds the open library (`null`: a session-only list); resolves once loaded. */
export const bindSavedTemplatesLibrary = store.bind
/** The user's saved layouts in save order (persisted in `library.json`). */
export const getSavedTemplates = store.get
export const subscribeSavedTemplates = store.subscribe

/** A saved layout by id; with `pages`, only one saved on that page count. */
export function findSavedTemplate(
  id: string,
  pages?: 1 | 2,
): SavedTemplate | undefined {
  return getSavedTemplates().find(
    (t) => t.id === id && (pages === undefined || t.pages === pages),
  )
}

/** Slots this close (percent points, each of x / y / w / h) are the same slot. */
const SAME_SLOT_PP = 0.5

/**
 * Designer spec `user-templates` UT2: the saved layout of this page count with
 * the same slots in the same order, if any (Save then adds nothing).
 */
export function findSameSavedTemplate(
  pages: 1 | 2,
  slots: readonly LayoutSlotPct[],
): SavedTemplate | undefined {
  // x, y, w, h of every slot in order: equal lengths = equal slot counts.
  const flat = (list: readonly LayoutSlotPct[]) =>
    list.flatMap((slot) => [slot.x, slot.y, slot.w, slot.h])
  const wanted = flat(slots)
  return getSavedTemplates().find((t) => {
    const have = flat(t.slots)
    return (
      t.pages === pages &&
      have.length === wanted.length &&
      have.every(
        (v, i) => Math.abs(v - (wanted[i] ?? Infinity)) <= SAME_SLOT_PP,
      )
    )
  })
}

function newId(): string {
  return `user-${crypto.randomUUID()}`
}

/** Kit `nextCustomName`: the first free "My layout N". */
export function nextTemplateName(): string {
  const names = new Set(getSavedTemplates().map((t) => t.name))
  let n = 1
  while (names.has(`My layout ${String(n)}`)) {
    n += 1
  }
  return `My layout ${String(n)}`
}

/** `pages`: page count of the spread the slots come from. */
export function addSavedTemplate(
  name: string,
  slots: readonly LayoutSlotPct[],
  pages: 1 | 2 = 2,
): SavedTemplate {
  const saved = { id: newId(), name, pages, slots }
  store.update((list) => [...list, saved])
  // Designer spec `user-templates` UT3: every change is announced (live region).
  setEditorStatus(`Saved “${name}” to My templates`)
  return saved
}

/** Blank or unchanged names keep the old one (kit `renameCustom`). */
export function renameSavedTemplate(id: string, name: string): void {
  const next = name.trim()
  const source = findSavedTemplate(id)
  if (next === '' || source === undefined || source.name === next) {
    return
  }
  store.update((list) =>
    list.map((t) => (t.id === id ? { ...t, name: next } : t)),
  )
  setEditorStatus(`Renamed to “${next}”`)
}

/** Kit `duplicateCustom`: "<name> copy", then "<name> copy 2"…, right after it. */
export function duplicateSavedTemplate(id: string): SavedTemplate | undefined {
  const list = getSavedTemplates()
  const index = list.findIndex((t) => t.id === id)
  const source = list[index]
  if (source === undefined) {
    return undefined
  }
  const names = new Set(list.map((t) => t.name))
  let name = `${source.name} copy`
  for (let k = 2; names.has(name); k += 1) {
    name = `${source.name} copy ${String(k)}`
  }
  const copy = { ...source, id: newId(), name }
  store.update((current) => {
    // Right after the source as stored now (gone elsewhere: at the end).
    const at = current.findIndex((t) => t.id === id) + 1 || current.length
    return [...current.slice(0, at), copy, ...current.slice(at)]
  })
  setEditorStatus(`Duplicated as “${name}”`)
  return copy
}

export function deleteSavedTemplate(id: string): void {
  const source = findSavedTemplate(id)
  if (source === undefined) {
    return
  }
  store.update((list) => list.filter((t) => t.id !== id))
  setEditorStatus(`Deleted “${source.name}”`)
}

/** The toast's `Undo` of a delete (the kit's `restoreTemplate`): `template` back at index `at` (past the end: last);
 *  nothing when a template with its id is there already. */
export function restoreSavedTemplate(
  template: SavedTemplate,
  at: number,
): void {
  store.update((list) =>
    list.some((t) => t.id === template.id)
      ? list
      : [...list.slice(0, at), template, ...list.slice(at)],
  )
}

/** The kit #/demo "My templates" (uikit sandbox `templates.ts` seed). */
export const KIT_TEMPLATES: readonly SavedTemplate[] = [
  {
    id: 'user-kit-opener',
    name: 'Travel opener',
    pages: 2,
    slots: [
      { x: 0, y: 0, w: 62, h: 100 },
      { x: 68, y: 30, w: 28, h: 40 },
    ],
  },
  {
    id: 'user-kit-polaroid',
    name: 'Polaroid pair',
    pages: 2,
    slots: [
      { x: 10, y: 14, w: 30, h: 60 },
      { x: 60, y: 24, w: 30, h: 60 },
    ],
  },
  {
    id: 'user-kit-quote',
    name: 'Quote + photo',
    pages: 2,
    slots: [{ x: 52, y: 8, w: 44, h: 84 }],
  },
]

/**
 * Test / dev seam: `?templates=kit` seeds the kit's three templates so parity
 * checks see "My templates 3". The deploy build drops it (literal env check).
 */
export function seedSavedTemplatesFromQuery(
  search = window.location.search,
): void {
  if (!(import.meta.env.DEV || import.meta.env.VITE_TEST_FIXTURES === '1')) {
    return
  }
  if (new URLSearchParams(search).get('templates') !== 'kit') {
    return
  }
  const missingFrom = (list: readonly SavedTemplate[]) => {
    const have = new Set(list.map((t) => t.id))
    return KIT_TEMPLATES.filter((t) => !have.has(t.id))
  }
  if (missingFrom(getSavedTemplates()).length > 0) {
    store.update((list) => [...list, ...missingFrom(list)])
  }
}

/** Test-only: forget the list and the library so the next read starts over. */
export const resetSavedTemplatesForTests = store.reset
/** Test-only: settles once every queued load / write has run. */
export const flushSavedTemplatesForTests = store.settled
