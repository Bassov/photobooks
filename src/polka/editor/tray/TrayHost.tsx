import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent,
} from 'react'
import { OverlayTriggerStateContext } from 'react-aria-components'
import { bookPrintProfile, pageCountRange, planFillBook } from '../../../core'
import {
  dispatchBookOp,
  getAssetCacheKey,
  getAssetDisplayName,
  getAssetTimeMs,
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../editor/bookStore'
import { setImportProgress } from '../../../editor/importProgressStore'
import { isAssetLowRes } from '../../../editor/pageFillLowRes'
import {
  getPhotoRootSessionSnapshot,
  subscribePhotoRootSession,
} from '../../../editor/photoRootSession'
import {
  getRelinkStatuses,
  subscribeRelink,
} from '../../../editor/relink/statusStore'
import { getSavedTemplates } from '../../../editor/savedTemplates'
import {
  changePhotoFolder,
  checkForNewPhotos,
} from '../../../editor/session/bookFromFolder'
import {
  ensureThumb,
  getThumbPublishGeneration,
  getThumbUrl,
  subscribeThumbPublishes,
} from '../../../editor/thumbCache'
import { Dialog } from '../../kit'
import { changeFolderWords, runToast, Tray, TRAY_SORTS } from '../../kitFrame'
import { end, start, useCarry } from '../state/carry'
import { choose, useReplace } from '../state/replace'
import { say } from '../state/toasts'
import { open, pickFrame, useView } from '../state/view'
import {
  fillOff,
  fillOrder,
  nextSpreadFrame,
  sortFromLabel,
  spreadPlacedIds,
  trayPhotos,
  type TraySource,
} from './trayPhotos'
import {
  readTrayTile,
  tileOfStyle,
  winForTile,
  writeTrayTile,
} from './trayPrefs'
import { useTrayRun } from './useTrayRun'

const readBook = () => getBookStoreSnapshot().book

/** A press becomes a carry once the pointer moves this far (a click stays a pick). */
const CARRY_SLOP = 4

/** The photos in the pointer's hand from the tray: carried once the press moves, put down on release. Where
 *  they land is the table's (P13). */
function carryFrom(e: PointerEvent<HTMLElement>, ids: readonly string[]) {
  const { pointerId, clientX, clientY } = e
  let carrying = false
  const move = (m: globalThis.PointerEvent) => {
    if (m.pointerId !== pointerId || carrying) return
    if (Math.hypot(m.clientX - clientX, m.clientY - clientY) < CARRY_SLOP)
      return
    carrying = true
    start({ kind: 'photos', assetIds: ids })
  }
  const up = (u: globalThis.PointerEvent) => {
    if (u.pointerId !== pointerId) return
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
    if (carrying) end()
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
}

/** Chrome's folder dialog for photos; null when it is closed without a choice or absent. */
async function pickPhotoFolder(): Promise<FileSystemDirectoryHandle | null> {
  try {
    return (await window.showDirectoryPicker?.({ mode: 'read' })) ?? null
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError')
      return null
    throw error
  }
}

/** The tray's kept height: restored as the kit tray's default (its `bounds` and the footer's `--pk-win-h`),
 *  saved from the root's own `--pk-tile-h` as the handle moves, forgotten by the handle's double click. */
function useTrayHeight() {
  const marker = useRef<HTMLSpanElement>(null)
  const [kept, setKept] = useState(readTrayTile)
  useEffect(() => {
    const footer = marker.current?.parentElement
    if (!footer) return
    if (kept === null) footer.style.removeProperty('--pk-win-h')
    else footer.style.setProperty('--pk-win-h', `${String(winForTile(kept))}px`)
  }, [kept])
  useEffect(() => {
    const footer = marker.current?.parentElement
    const tray = footer?.querySelector<HTMLElement>(':scope > .pk-tray')
    if (!footer || !tray) return
    const watch = new MutationObserver(() => {
      const tile = tileOfStyle(tray.style.getPropertyValue('--pk-tile-h'))
      if (tile !== null) writeTrayTile(tile)
    })
    watch.observe(tray, { attributes: true, attributeFilter: ['style'] })
    const reset = (e: MouseEvent) => {
      if (
        !(e.target instanceof Element) ||
        !e.target.closest('.pk-tray-handle')
      )
        return
      writeTrayTile(null)
      setKept(null)
    }
    footer.addEventListener('dblclick', reset)
    return () => {
      watch.disconnect()
      footer.removeEventListener('dblclick', reset)
    }
  }, [])
  const bounds = useMemo(
    () =>
      kept === null ? undefined : () => new DOMRect(0, 0, 0, winForTile(kept)),
    [kept],
  )
  return { marker, bounds }
}

/** The photo tray (Spec rd-prod-w2 §8 P10): the kit's `Tray` fed by today's book, gallery, import, relink and
 *  photo folder stores. */
export function TrayHost() {
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
  const relink = useSyncExternalStore(
    subscribeRelink,
    getRelinkStatuses,
    getRelinkStatuses,
  )
  const thumbs = useSyncExternalStore(
    subscribeThumbPublishes,
    getThumbPublishGeneration,
    getThumbPublishGeneration,
  )
  const folder = useSyncExternalStore(
    subscribePhotoRootSession,
    getPhotoRootSessionSnapshot,
    getPhotoRootSessionSnapshot,
  ).photoFolderLabel
  const view = useView()
  const carry = useCarry()
  const replace = useReplace()
  const { run, leftOut, onLeftOut } = useTrayRun()
  const [leftOutOpen, setLeftOutOpen] = useState(false)
  const [asking, setAsking] = useState(false)
  const checking = useRef(false)
  const { marker, bounds } = useTrayHeight()

  const source = useMemo<TraySource>(
    () => ({
      name: getAssetDisplayName,
      timeMs: getAssetTimeMs,
      lowRes: isAssetLowRes,
      missing: (id) => relink.get(id) === 'missing',
      thumb: getThumbUrl,
    }),
    [relink],
  )
  // each photo's thumb comes from the derived cache, as a mounted filmstrip tile asks for it
  useEffect(() => {
    for (const id of book.gallery) ensureThumb(id, getAssetCacheKey(id))
  }, [book.gallery, book.assets])
  const placed = useMemo(() => spreadPlacedIds(book), [book])
  const photos = useMemo(
    () => trayPhotos(book, placed, source),
    // a thumb that lands is a new generation
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [book, placed, source, thumbs],
  )
  const off = useMemo(() => {
    const usable = fillOrder(book, placed, 'added', source)
    const plan =
      usable.length === 0
        ? null
        : planFillBook(
            book,
            usable.slice(0, 1),
            pageCountRange(bookPrintProfile(book)).max,
          )
    return fillOff(
      usable.length,
      plan === null ? 0 : plan.intoFrames + plan.onNewSpreads,
    )
  }, [book, placed, source])
  const name = folder ?? book.title ?? ''

  const fill = () => {
    const now = readBook()
    const sort = sortFromLabel(
      marker.current?.parentElement
        ?.querySelector('[aria-label^="Sort: "]')
        ?.getAttribute('aria-label'),
      TRAY_SORTS,
    )
    dispatchBookOp({
      type: 'fillBook',
      assetIds: fillOrder(now, spreadPlacedIds(now), sort, source),
      templates: getSavedTemplates(),
      maxPages: pageCountRange(bookPrintProfile(now)).max,
    })
  }
  const check = () => {
    if (checking.current) return
    checking.current = true
    void checkForNewPhotos()
      .then((fresh) => {
        say({
          key: 'tray-check',
          text: runToast({ kind: 'check', all: fresh }, name, fresh, 0).text,
        })
      })
      .finally(() => {
        checking.current = false
      })
  }
  const changeFolder = async () => {
    const directory = await pickPhotoFolder()
    if (directory === null) return
    await changePhotoFolder(directory, { onImportProgress: setImportProgress })
  }
  const go = (assetId: string) => {
    const last =
      view.view === 'spread' &&
      view.spreadId !== null &&
      view.pickedFrame !== null
        ? { spreadId: view.spreadId, frameId: view.pickedFrame }
        : null
    const to = nextSpreadFrame(readBook(), assetId, last)
    if (to === null) return
    open(to.spreadId)
    pickFrame(to.frameId)
  }
  const question = useMemo(
    () => ({
      isOpen: asking,
      setOpen: setAsking,
      open: () => {
        setAsking(true)
      },
      close: () => {
        setAsking(false)
      },
      toggle: () => {
        setAsking((a) => !a)
      },
      point: null,
      setPoint: () => undefined,
    }),
    [asking],
  )

  return (
    <>
      <span ref={marker} hidden />
      <Tray
        photos={photos}
        folder={name}
        {...(bounds === undefined ? {} : { bounds })}
        cover={view.view === 'cover'}
        run={run}
        leftOut={leftOut}
        leftOutOpen={leftOutOpen}
        onLeftOutOpen={setLeftOutOpen}
        onLeftOut={onLeftOut}
        onCheck={check}
        onChangeFolder={() => {
          setAsking(true)
        }}
        {...(replace.on === null ? {} : { onChoose: choose })}
        onCarry={(e, ids) => {
          carryFrom(e, ids)
        }}
        {...(carry.what?.kind === 'photos'
          ? { sources: carry.what.assetIds }
          : {})}
        onGo={go}
        fill={{ off, onFill: fill }}
      />
      <OverlayTriggerStateContext.Provider value={question}>
        <Dialog
          title="Change the photo folder?"
          confirm="Choose a folder…"
          onConfirm={() => {
            void changeFolder()
          }}
        >
          {changeFolderWords(name)}
        </Dialog>
      </OverlayTriggerStateContext.Provider>
    </>
  )
}
