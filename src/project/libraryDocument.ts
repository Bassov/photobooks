import { z } from 'zod'
import {
  builtInPrintProfiles,
  DEFAULT_PRINT_PROFILE_ID,
  printProfileSchema,
  type PrintProfile,
  type SavedTemplate,
} from '../core'
import type { BookPublishEntry, LibraryMeta, SiteSettings } from './types'

export const LIBRARY_SCHEMA_VERSION = 4

export type LibraryParseResult =
  | { ok: true; meta: LibraryMeta }
  | {
      ok: false
      code: 'newer-schema'
      schemaVersion: number
      supportedVersion: number
    }
  | { ok: false; code: 'corrupted' }

type LibraryMigrateFailure = Extract<
  LibraryParseResult,
  { ok: false; code: 'newer-schema' }
>

/*
 * Built per parse (like the book cover schema) so that its mutants are
 * reachable by per-test mutant switching.
 */
function makeLibrarySchema() {
  const entry = z
    .object({
      status: z.enum(['draft', 'published']),
      onlineAt: z.string().min(1).optional(),
    })
    .transform(({ status, onlineAt }): BookPublishEntry =>
      onlineAt === undefined ? { status } : { status, onlineAt },
    )
  return z.object({ books: z.record(z.string().min(1), entry) })
}

/*
 * Bounded so a crafted file cannot overflow the frame math to `Infinity` (a
 * book that no longer saves) or ask for unbounded frames. Slots may sit off
 * the trim (bleed, pasteboard), so the bounds are wide.
 */
const MAX_SLOT_PCT = 1000
const MAX_SLOTS = 500

function makeTemplateSchema() {
  const pct = z.number().min(-MAX_SLOT_PCT).max(MAX_SLOT_PCT)
  return z.object({
    id: z.string().regex(/^user-[\w-]+$/),
    name: z.string().trim().min(1),
    pages: z.union([z.literal(1), z.literal(2)]),
    slots: z
      .array(z.object({ x: pct, y: pct, w: pct.positive(), h: pct.positive() }))
      .min(1)
      .max(MAX_SLOTS),
  })
}

/**
 * Saved layouts from untrusted input (`library.json`, the legacy
 * `localStorage` list): a non-list reads as none, and each invalid entry is
 * dropped on its own so one bad template never loses the others.
 */
export function parseSavedTemplates(input: unknown): SavedTemplate[] {
  return parseEach(input, makeTemplateSchema)
}

/**
 * The pre-`library.json` `localStorage` list: entries carry no `pages`, and
 * every one was saved on a two-page spread.
 */
export function parseLegacySavedTemplates(input: unknown): SavedTemplate[] {
  return parseEach(input, () =>
    makeTemplateSchema()
      .omit({ pages: true })
      .transform((entry) => ({ ...entry, pages: 2 as const })),
  )
}

/**
 * Custom printer profiles from untrusted `library.json`: each invalid entry,
 * or one that reuses a built-in id (built-ins win the lookup), is dropped on
 * its own; a non-list reads as none.
 */
export function parsePrintProfiles(input: unknown): PrintProfile[] {
  const builtInIds = new Set(builtInPrintProfiles().map(({ id }) => id))
  return parseEach(input, printProfileSchema).filter(
    ({ id }) => !builtInIds.has(id),
  )
}

/** The default profile id of new books; absent or not an id → Generic. */
export function parseDefaultPrintProfileId(input: unknown): string {
  return typeof input === 'string' && input !== ''
    ? input
    : DEFAULT_PRINT_PROFILE_ID
}

/** Designer spec site-settings S4: title and author ≤ 80, intro ≤ 160. */
export const SITE_TEXT_MAX = { title: 80, author: 80, intro: 160 } as const

/**
 * One line of site text: trimmed, inner whitespace (newlines too) collapsed
 * to one space and clipped to `max` characters; empty or not a string →
 * absent.
 */
function siteText(input: unknown, max: number): string | undefined {
  if (typeof input !== 'string') {
    return undefined
  }
  const line = Array.from(input.replace(/\s+/g, ' ').trim())
    .slice(0, max)
    .join('')
    .trimEnd()
  return line === '' ? undefined : line
}

/** Site settings of `library.json`; no field left → absent. */
export function parseSiteSettings(input: unknown): SiteSettings | undefined {
  if (!isRecord(input)) {
    return undefined
  }
  const site: SiteSettings = {}
  for (const key of ['title', 'author', 'intro'] as const) {
    const text = siteText(input[key], SITE_TEXT_MAX[key])
    if (text !== undefined) {
      site[key] = text
    }
  }
  return Object.keys(site).length === 0 ? undefined : site
}

/**
 * The schema is built on the first entry, not per call: most libraries hold
 * no templates or custom profiles, and building a schema costs far more than
 * parsing an empty list.
 */
function parseEach<T>(input: unknown, makeSchema: () => z.ZodType<T>): T[] {
  if (!Array.isArray(input)) {
    return []
  }
  let schema: z.ZodType<T> | undefined
  return input.flatMap((entry: unknown) => {
    schema ??= makeSchema()
    const parsed = schema.safeParse(entry)
    return parsed.success ? [parsed.data] : []
  })
}

function isRecord(input: unknown): input is Record<string, unknown> {
  return input !== null && typeof input === 'object' && !Array.isArray(input)
}

/** v0 documents carry no `schemaVersion`; v1 stamps it. */
function migrateV0ToV1(
  input: Record<string, unknown>,
): Record<string, unknown> {
  return { ...input, schemaVersion: 1 }
}

/** v1 holds no fields; v2 adds the per-book publish status map. */
function migrateV1ToV2(
  input: Record<string, unknown>,
): Record<string, unknown> {
  return { ...input, schemaVersion: 2, books: {} }
}

/** v3 adds the user's saved layouts (My templates). */
function migrateV2ToV3(
  input: Record<string, unknown>,
): Record<string, unknown> {
  return { ...input, schemaVersion: 3, templates: [] }
}

/** v4 adds custom printer profiles and the default profile of new books. */
function migrateV3ToV4(
  input: Record<string, unknown>,
): Record<string, unknown> {
  return {
    ...input,
    schemaVersion: 4,
    printProfiles: [],
    defaultPrintProfileId: DEFAULT_PRINT_PROFILE_ID,
  }
}

/**
 * Pure parse + migration chain for `library.json`. Anything that is not a
 * JSON object is treated as an empty v0 document; versions above
 * {@link LIBRARY_SCHEMA_VERSION} are rejected so they are never overwritten.
 */
export function migrateLibrary(
  input: unknown,
): { ok: true; value: Record<string, unknown> } | LibraryMigrateFailure {
  let doc: Record<string, unknown> = isRecord(input) ? input : {}
  const raw = doc.schemaVersion
  const version = typeof raw === 'number' && Number.isFinite(raw) ? raw : 0
  if (version > LIBRARY_SCHEMA_VERSION) {
    return {
      ok: false,
      code: 'newer-schema',
      schemaVersion: version,
      supportedVersion: LIBRARY_SCHEMA_VERSION,
    }
  }
  if (version < 1) {
    doc = migrateV0ToV1(doc)
  }
  if (version < 2) {
    doc = migrateV1ToV2(doc)
  }
  if (version < 3) {
    doc = migrateV2ToV3(doc)
  }
  if (version < 4) {
    doc = migrateV3ToV4(doc)
  }
  return { ok: true, value: doc }
}

export function parseLibrary(input: unknown): LibraryParseResult {
  const migrated = migrateLibrary(input)
  if (!migrated.ok) {
    return migrated
  }
  const parsed = makeLibrarySchema().safeParse(migrated.value)
  if (!parsed.success) {
    return { ok: false, code: 'corrupted' }
  }
  return {
    ok: true,
    meta: {
      books: parsed.data.books,
      templates: parseSavedTemplates(migrated.value.templates),
      printProfiles: parsePrintProfiles(migrated.value.printProfiles),
      defaultPrintProfileId: parseDefaultPrintProfileId(
        migrated.value.defaultPrintProfileId,
      ),
      ...withSite(migrated.value.site),
    },
  }
}

/** `{ site }` when any site setting is set, else nothing (no `site` key). */
export function withSite(input: unknown): { site?: SiteSettings } {
  const site = parseSiteSettings(input)
  return site === undefined ? {} : { site }
}

export function serializeLibrary(meta: LibraryMeta): Record<string, unknown> {
  return {
    schemaVersion: LIBRARY_SCHEMA_VERSION,
    books: meta.books ?? {},
    templates: meta.templates ?? [],
    printProfiles: meta.printProfiles ?? [],
    defaultPrintProfileId:
      meta.defaultPrintProfileId ?? DEFAULT_PRINT_PROFILE_ID,
    ...withSite(meta.site),
  }
}
