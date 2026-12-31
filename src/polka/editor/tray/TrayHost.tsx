import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent,
} from 'react'
import { OverlayTriggerStateContext } from 'react-aria-components'
import {
  dispatchBookOp,
  getAssetCacheKey,
  getAssetTimeMs,
  getBookPrintProfiles,
  getBookStoreSnapshot,
  getLatestAssetSessionMeta,
  subscribeBookPool,
  subscribeBookStore,
} from '../../../editor/bookStore'
import { setImportProgress } from '../../../editor/importProgressStore'
import { lowResRule } from '../../../editor/pageFillLowRes'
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
  getThumbUrl,
  subscribeThumb,
} from '../../../editor/thumbCache'
import { regrantPhotoFolder } from '../../../editor/projectSession'
import { displayBookTitle } from '../../../project/bookTitle'
import { Dialog } from '../../kit'
import { TrayNotice, TrayNoticeButton } from '../../kitBook'
import { changeFolderWords, runToast, Tray, TRAY_SORTS } from '../../kitFrame'
import { useTrayMaking } from '../making/makingModel'
import { useMissingTray } from '../missing/missingModel'
import { ReviewHost } from '../missing/ReviewHost'
import { end, start, useCarry } from '../state/carry'
import { choose, useReplace } from '../state/replace'
import { say } from '../state/toasts'
import { useMode } from '../state/mode'
import { open, pickFrame, useView } from '../state/view'
import { trayThumbLanes } from './stripScroll'
import { trayMetaKey } from './trayMeta'
import { tileTip } from './tileTip'
import {
  fillOff,
  fillOrder,
  fillPages,
  firstFillPhoto,
  nextSpreadFrame,
  spreadPlacedIds,
  trayFileName,
  trayPhotoKeeper,
  traySortIn,
  type TraySource,
} from './trayPhotos'
import {
  readTrayTile,
  tileOfStyle,
  trayParts,
  winForTile,
  writeTrayTile,
} from './trayPrefs'
import { askState } from './trayAsk'
import { RemoveHost } from './RemoveHost'
import { useRemove } from './useRemove'
import { sameItems, useSame } from '../state/useSame'
import { useCalm } from '../state/useCalm'
import { useTrayRun } from './useTrayRun'

const readBook = () => getBookStoreSnapshot().book
/** The list holds a photo whose file is not in its folder: the tray shows `N missing`. */
const anyMissing = (photos: readonly { missing?: boolean }[]): boolean =>
  photos.some((p) => p.missing === true)
/** Outside a folder's read the tray follows the book at once, an edit's marks in the same frame; a read's portions
 *  and an edit made during it go at the next beat (`useCalm`). */
function outsideRead(): boolean {
  return !getBookStoreSnapshot().importRunning
}

/** The tiles' pictures: each drawn tile watches its own thumb, so a thumb that lands draws that tile, not the tray of
 *  hundreds (thumb-background-warm, thumb-bulk-hydrate, thumb-warm-slice), and asks for it as it mounts: the strip
 *  draws the tiles in its view and near it, so a fling's end asks for its own, and the folder's other photos wait
 *  for the idle warm lane (thumbs-for-drawn-tiles). Watched first, so the cache reads a watched photo first. */
const TILE_PICTURES = {
  get: getThumbUrl,
  subscribe: (id: string, onChange: () => void) => {
    const off = subscribeThumb(id, onChange)
    askThumbSoon(id)
    return off
  },
}

/** The tiles mounted since the last ask, in their order. */
const thumbAsks: string[] = []

/** A mounted tile's thumb asked for in a task after the commit that drew it, with the other tiles of that commit:
 *  each ask works out the photo's cache key (a hash), and a strip's first screen of tiles asked in the commit's
 *  own task made it one of the read's longest at 4x CPU (big-folder-4x-longest-task). */
function askThumbSoon(id: string): void {
  thumbAsks.push(id)
  if (thumbAsks.length > 1) return
  setTimeout(() => {
    for (const asked of thumbAsks.splice(0)) {
      ensureThumb(asked, getAssetCacheKey(asked))
    }
  }, 0)
}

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

/** Chrome's folder dialog for photos; null when it is closed without a choice, refused or absent. */
async function pickPhotoFolder(): Promise<FileSystemDirectoryHandle | null> {
  try {
    return (await window.showDirectoryPicker?.({ mode: 'read' })) ?? null
  } catch {
    return null
  }
}

/** The tray's kept height: restored as the kit tray's default (its `bounds` and the footer's `--pk-win-h`),
 *  saved from the root's own `--pk-tile-h` as the handle moves, forgotten by the handle's double click. */
function useTrayHeight() {
  const marker = useRef<HTMLSpanElement>(null)
  const [kept, setKept] = useState(readTrayTile)
  useEffect(() => {
    const { footer } = trayParts(marker.current)
    if (kept === null) footer.style.removeProperty('--pk-win-h')
    else footer.style.setProperty('--pk-win-h', `${String(winForTile(kept))}px`)
  }, [kept])
  useEffect(() => {
    const { footer, tray } = trayParts(marker.current)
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
  // the product has no demo window: without a kept height the viewport's
  const bounds = () =>
    new DOMRect(
      0,
      0,
      window.innerWidth,
      kept === null ? window.innerHeight : winForTile(kept),
    )
  return { marker, bounds }
}

/** The photo tray (Spec rd-prod-w2 §8 P10): the kit's `Tray` fed by today's book, gallery, import, relink and
 *  photo folder stores. */
export function TrayHost() {
  // each portion of a folder being read reaches the tray as a transition, while the rest of the editor hears of it
  // now and then (`subscribeBookPool`): a click, the wheel or a placing goes first (read-leaves-the-editor-free)
  const book = useCalm(subscribeBookPool, readBook, outsideRead)
  // the low-res rule reads sizes and print profiles, which publish without a new book
  // decoded sizes land as a meta-only publish: the book object stays the same. Only a name or a size changes the
  // key; a publish of aspects alone keeps it, so the tray is not made again for it (thumb-warm-slice)
  const [readSizes] = useState(() => {
    const metaKey = trayMetaKey()
    return () => metaKey(getBookStoreSnapshot().sessionMeta)
  })
  const sizes = useCalm(subscribeBookPool, readSizes, outsideRead)
  const profiles = useSyncExternalStore(
    subscribeBookStore,
    getBookPrintProfiles,
  )
  const relink = useSyncExternalStore(subscribeRelink, getRelinkStatuses)
  const photoRoot = useSyncExternalStore(
    subscribePhotoRootSession,
    getPhotoRootSessionSnapshot,
  )
  const folder = photoRoot.photoFolderLabel
  // Chrome asks again for the folder; a refused ask says so and can ask again (its files are still there)
  const withheld = photoRoot.photoAccessPhase === 'permission-required'
  const why = photoRoot.photoAccessRefused ? 'refused' : 'ask'
  const view = useView()
  // the full tray stands in Design only on a spread with its photos shown (EditorScreen's `design`)
  const design = useMode() === 'design' && view.view === 'spread'
  const carry = useCarry()
  const replace = useReplace()
  const { run, leftOut, onLeftOut } = useTrayRun()
  const [leftOutOpen, setLeftOutOpen] = useState(false)
  const placing = useTrayMaking(setLeftOutOpen)
  const [asking, setAsking] = useState(false)
  const checking = useRef(false)
  const { marker, bounds } = useTrayHeight()

  const source = useMemo<TraySource>(
    () => ({
      // the latest name, queued or landed, never the id while it is queued (M324)
      name: (id) =>
        trayFileName(
          getBookStoreSnapshot().book,
          id,
          getLatestAssetSessionMeta(id)?.name,
        ),
      timeMs: getAssetTimeMs,
      // the trim and print thresholds read once per list, not per photo
      lowRes: lowResRule(),
      missing: (id) => relink.get(id) === 'missing',
      // a name or a size that lands is in the photo's own session meta (a new entry for it alone): the tray reads
      // that photo again, not the thousands of a big folder (big-folder-slow-computer)
      stamp: (id) => getBookStoreSnapshot().sessionMeta.get(id),
    }),
    // a trim or a print profile that lands recounts low-res; a thumb that lands draws its tile alone (TILE_PICTURES)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [relink, profiles, book.settings.trim, book.printProfile],
  )
  // a photo's thumb is asked for by its drawn tile alone (TILE_PICTURES); while the book has photos: the old
  // editor's warm lane, on Polka too (in idle time every gallery photo's thumb is encoded and stored, so a reload
  // reads it back instead of decoding the photo again, and a photo it cannot read is named not added however far
  // from the view; thumb-background-warm, e2e-photos-perf-polka, thumbs-for-drawn-tiles), the strip quiets the
  // pipeline while it scrolls, as the old filmstrip does, and the tiles in its view get their thumbs first
  // (filmstrip-stuck-thumbs)
  const hasPhotos = book.gallery.length > 0
  useEffect(
    () =>
      hasPhotos ? trayThumbLanes(trayParts(marker.current).tray) : undefined,
    [hasPhotos, marker],
  )
  // the placed marks read the spreads alone: a portion of photos read in keeps them
  const spreads = book.spreads
  const placed = useMemo(() => spreadPlacedIds(spreads), [spreads])
  // only the photos that changed are made again, the others keep their entries; a book edit that leaves every tile
  // as it was (a page-number switch, a grid number) keeps the list: the kit's tray and its grid of tiles are not
  // drawn again for it (tray-derives-changed-photos)
  const [keepPhotos] = useState(trayPhotoKeeper)
  const photos = useSame(
    useMemo(
      () => keepPhotos(book, placed, source),
      // a size or a name that lands (`sizes`) is read by the photo's stamp
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [keepPhotos, book, placed, source, sizes],
    ),
    sameItems,
  )
  // the fill check reads the first photo a fill would place; the whole order is worked out on the press (`fill`)
  const first = firstFillPhoto(book, placed, source)
  const off = useMemo(() => fillOff(book, first), [book, first])
  // the folder button's name: a book with no folder and no title reads as the bar does, never an empty button
  const name = folder ?? displayBookTitle(book.title)
  const removing = useRemove(photos, () => trayParts(marker.current).tray)
  // the grid of tiles follows the list as a deferred render: hundreds of tiles drawn again are drawn in slices
  // that a frame can interrupt, not in one long task (thumb-warm-slice)
  const deferred = useDeferredValue(removing.photos)
  // the first missing photo, or the last one found again, changes the tray's head (`N missing`): drawn at once. A
  // deferred render of thousands of tiles starts over with every urgent publish elsewhere (a reopened folder's
  // records are patched each frame after its check), so the link waited seconds for them on a slow computer
  // (polka-reopen-no-false-missing)
  const shown =
    anyMissing(removing.photos) === anyMissing(deferred)
      ? deferred
      : removing.photos

  const fill = () => {
    const now = readBook()
    const sort = traySortIn(trayParts(marker.current).footer, TRAY_SORTS)
    dispatchBookOp({
      type: 'fillBook',
      assetIds: fillOrder(now, spreadPlacedIds(now.spreads), sort, source),
      templates: getSavedTemplates(),
      // the pages the book has: the fill adds no spread (fill-adds-no-pages)
      maxPages: fillPages(now),
    })
  }
  const check = () => {
    if (checking.current) return
    // a withheld folder is not read: the check asks Chrome again (granted, the folder is read and checked then)
    if (withheld) {
      void regrantPhotoFolder()
      return
    }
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
    // only an open spread has a picked frame
    const to = nextSpreadFrame(readBook(), assetId, {
      spreadId: view.spreadId,
      frameId: view.pickedFrame,
    })
    if (to === null) return
    open(to.spreadId)
    pickFrame(to.frameId)
  }
  const question = askState(asking, setAsking)
  const missing = useMissingTray()

  return (
    <>
      <span ref={marker} hidden />
      <Tray
        photos={shown}
        pictures={TILE_PICTURES}
        folder={name}
        bounds={bounds}
        cover={view.view === 'cover'}
        run={run}
        placing={placing}
        leftOut={leftOut}
        leftOutOpen={leftOutOpen}
        onLeftOutOpen={setLeftOutOpen}
        onLeftOut={onLeftOut}
        onCheck={check}
        onChangeFolder={() => {
          question.open()
        }}
        {...(replace.on === null ? {} : { onChoose: choose })}
        onCarry={(e, ids) => {
          carryFrom(e, ids)
        }}
        {...(carry.what?.kind === 'photos'
          ? { sources: carry.what.assetIds }
          : {})}
        onGo={go}
        // Design names a placed tile's place (M320); Arrange keeps the file name, as the kit's
        {...(design ? { tipOf: (id: string) => tileTip(book, id) } : {})}
        onRemove={removing.remove}
        leaving={removing.leaving}
        fill={{ off, onFill: fill }}
        // Chrome asks again before the folder is read (rd-book hand-off 4.10): one press re-grants it
        {...(withheld
          ? {
              withheld: {
                notice: <TrayNotice why={why} folder={name} />,
                action: (
                  <TrayNoticeButton
                    why={why}
                    folder={name}
                    onPress={() => {
                      void regrantPhotoFolder()
                    }}
                  />
                ),
              },
            }
          : {})}
        missingReview={<ReviewHost />}
        {...missing}
      />
      <RemoveHost folder={name} dialog={removing.dialog} />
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
