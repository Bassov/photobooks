import {
  DEFAULT_PRINT_PROFILE_ID,
  genericPrintProfile,
  type PrintProfile,
} from '../core'
import {
  parseDefaultPrintProfileId,
  parsePrintProfiles,
} from '../project/libraryDocument'
import { dispatchBookOp, setBookPrintProfiles } from './bookStore'
import { createLibraryFieldStore } from './libraryFieldStore'

/** Settings → Print presets: the library's custom profiles and its default. */
export interface PrintProfilesState {
  customs: readonly PrintProfile[]
  defaultId: string
}

const EMPTY: PrintProfilesState = {
  customs: [],
  defaultId: DEFAULT_PRINT_PROFILE_ID,
}

const store = createLibraryFieldStore<PrintProfilesState>({
  empty: EMPTY,
  load: (meta) => ({
    value: {
      customs: parsePrintProfiles(meta.printProfiles),
      defaultId: parseDefaultPrintProfileId(meta.defaultPrintProfileId),
    },
  }),
  store: (meta, next) => ({
    ...meta,
    printProfiles: next.customs,
    defaultPrintProfileId: next.defaultId,
  }),
  /** Designer spec printer-presets D6: the list stays in memory for the session. */
  writeFailedStatus: "Couldn't save print profiles to the library folder",
  seed: () => {
    seedPrintProfilesFromQuery()
  },
  /** Book paint and low-res marks resolve with the same customs. */
  onChange: (next) => {
    setBookPrintProfiles(next.customs)
  },
})

const update = store.update

/** Binds the open library (`null`: session-only profiles); resolves once loaded. */
export const bindPrintProfilesLibrary = store.bind
/** Settles once every queued load / write of `library.json` has run. */
export const printProfilesSettled = store.settled
export const subscribePrintProfiles = store.subscribe

export function getPrintProfilesState(): PrintProfilesState {
  return store.get()
}

/** The library's custom profiles in creation order. */
export function getPrintProfiles(): readonly PrintProfile[] {
  return store.get().customs
}

function newId(): string {
  return `custom-${crypto.randomUUID()}`
}

/** Spec D9: "<name> (copy)", then "(copy 2)", "(copy 3)" … */
export function copyName(name: string, taken: readonly string[]): string {
  const root = name.replace(/ \(copy(?: \d+)?\)$/, '')
  const names = new Set(taken)
  let candidate = `${root} (copy)`
  for (let n = 2; names.has(candidate); n += 1) {
    candidate = `${root} (copy ${String(n)})`
  }
  return candidate
}

/** Duplicate: the copy joins the list at once (the editor opens on it). */
export function duplicatePrintProfile(
  source: PrintProfile,
  taken: readonly string[],
): PrintProfile {
  const copy: PrintProfile = {
    ...source,
    id: newId(),
    name: copyName(source.name, taken),
    basedOn: source.name,
  }
  update((state) => ({ ...state, customs: [...state.customs, copy] }))
  return copy
}

/** New profile: Generic's values, not in the list until it is saved. */
export function newPrintProfile(): PrintProfile {
  const generic = genericPrintProfile()
  return { ...generic, id: newId(), name: 'New profile', basedOn: generic.name }
}

/**
 * Adds or replaces `profile`; the open book using it follows (Spec D6
 * snapshot refresh, not an undo step).
 */
export function savePrintProfile(profile: PrintProfile): void {
  update((state) => ({
    ...state,
    customs: state.customs.some((custom) => custom.id === profile.id)
      ? state.customs.map((custom) =>
          custom.id === profile.id ? profile : custom,
        )
      : [...state.customs, profile],
  }))
  dispatchBookOp({ type: 'refreshPrintProfile', profile })
}

/** Books keep their snapshot; a deleted default falls back to Generic. */
export function deletePrintProfile(id: string): void {
  update((state) => ({
    customs: state.customs.filter((custom) => custom.id !== id),
    defaultId:
      state.defaultId === id ? DEFAULT_PRINT_PROFILE_ID : state.defaultId,
  }))
}

export function setDefaultPrintProfileId(id: string): void {
  if (id !== store.get().defaultId) {
    update((state) => ({ ...state, defaultId: id }))
  }
}

/** The kit's sample custom (`uikit` printProfiles `SAMPLE_CUSTOMS`). */
export function kitSampleProfile(): PrintProfile {
  return {
    ...genericPrintProfile(),
    id: 'custom-kit-sample',
    name: 'Photo book 300 ppi',
    basedOn: 'Generic',
    trimMinMm: 152,
    trimMaxMm: 305,
    bleedMinMm: 5,
    bleedMaxMm: 5,
    safeMarginMm: 15,
    pageCount: { min: 24, step: 2, max: 240 },
    dpi: { warn: 300, min: 150 },
  }
}

/**
 * Test / dev seam: `?printProfiles=kit` adds the kit's sample custom so e2e
 * and perf have a second profile. The deploy build drops it.
 */
export function seedPrintProfilesFromQuery(
  search = window.location.search,
): void {
  if (!(import.meta.env.DEV || import.meta.env.VITE_TEST_FIXTURES === '1')) {
    return
  }
  if (new URLSearchParams(search).get('printProfiles') !== 'kit') {
    return
  }
  const sample = kitSampleProfile()
  const has = (state: PrintProfilesState) =>
    state.customs.some((custom) => custom.id === sample.id)
  if (!has(store.get())) {
    update((state) =>
      has(state) ? state : { ...state, customs: [...state.customs, sample] },
    )
  }
}

/** Test-only: forget the profiles and the library. */
export function resetPrintProfilesForTests(): void {
  store.reset()
  setBookPrintProfiles(EMPTY.customs)
}
