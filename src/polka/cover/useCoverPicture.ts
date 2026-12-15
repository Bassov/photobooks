import { useSyncExternalStore } from 'react'
import { tryCacheKeyFromAsset } from '../../assets/cacheKey'
import type { Book } from '../../core'
import {
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../editor/bookStore'
import {
  getProblemRevisionSnapshot,
  missingAssetChecker,
} from '../../editor/relink/hatch'
import { subscribeRelink } from '../../editor/relink/statusStore'
import { useCachedCoverUrl } from '../../editor/useCachedCoverUrl'
import type { CoverPicture } from './coverModel'

const readBook = () => getBookStoreSnapshot().book

/** The open book, as the cover's screens read it. */
export const useBook = (): Book =>
  useSyncExternalStore(subscribeBookStore, readBook, readBook)

/** The front photo's picture: the sharpest cached image of its file (the shelf's tile reads the same), and whether
 *  the file is found missing. */
export function useCoverPicture(book: Book): CoverPicture {
  const revision = useSyncExternalStore(
    subscribeRelink,
    getProblemRevisionSnapshot,
    getProblemRevisionSnapshot,
  )
  const { assetId } = book.cover.front
  const asset = assetId === undefined ? undefined : book.assets[assetId]
  const src = useCachedCoverUrl(
    asset === undefined ? undefined : tryCacheKeyFromAsset(asset),
  )
  return {
    src,
    missing: assetId !== undefined && missingAssetChecker(revision)(assetId),
  }
}

/** While the picture is on its way the face shows its ground (an empty picture in the kit's place). */
export const waiting = (picture: CoverPicture): { picture?: null } =>
  picture.src === undefined ? { picture: null } : {}
