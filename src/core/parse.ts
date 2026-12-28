import { dropDeadAssetRefs, noteEmptiedOnLoad } from './deadRefs'
import { checkBookInvariants, type InvariantViolation } from './invariants'
import { migrateToCurrent } from './migrate'
import { withOwnAssetsOnly } from './ownAssets'
import { bookSchema, type Book } from './schema'

export type ParseResult =
  /** `emptied`: distinct dead photos dropped from frames, cover, endpapers. */
  | { ok: true; book: Book; emptied?: number }
  | {
      ok: false
      code: 'newer-schema'
      schemaVersion: number
      supportedVersion: number
    }
  | { ok: false; code: 'invalid-shape'; message: string }
  | { ok: false; code: 'invariant'; violation: InvariantViolation }

export function parseBook(input: unknown): ParseResult {
  const migrated = migrateToCurrent(input)
  if (!migrated.ok) {
    if (migrated.code === 'newer-schema') {
      return {
        ok: false,
        code: 'newer-schema',
        schemaVersion: migrated.schemaVersion,
        supportedVersion: migrated.supportedVersion,
      }
    }
    return { ok: false, code: 'invalid-shape', message: migrated.message }
  }

  const parsed = bookSchema.safeParse(migrated.value)
  if (!parsed.success) {
    return {
      ok: false,
      code: 'invalid-shape',
      message: parsed.error.issues[0]?.message ?? 'Invalid book shape',
    }
  }

  // A photo removed while an older or redo step still showed it may have
  // been saved: its frame, cover panel or endpaper opens empty.
  const { book, emptied } = dropDeadAssetRefs(parsed.data)
  const invariants = checkBookInvariants(book)
  if (!invariants.ok) {
    return { ok: false, code: 'invariant', violation: invariants.violation }
  }

  if (emptied === 0) {
    return { ok: true, book }
  }
  noteEmptiedOnLoad(book, emptied)
  return { ok: true, book, emptied }
}

/**
 * A plain copy to write: a photo no longer in `assets` is not written, and
 * neither is an `assets` entry the book does not use or keep in its tray.
 */
export function serializeBook(book: Book): unknown {
  return structuredClone(withOwnAssetsOnly(dropDeadAssetRefs(book).book))
}
