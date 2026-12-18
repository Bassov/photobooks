/**
 * Nightly full mutation run, split into shards that each fit one CI job.
 * `STRYKER_SHARD=<index>` narrows `stryker.config.mjs` `mutate` to one shard;
 * the base excludes (`!…`) always apply. The last shard is the catch-all: the
 * base includes minus every other shard, so a new `src/` dir is never dropped.
 * Sizes are balanced by mutant count and CI rate (2026-12-18: 2.5k–8.1k
 * mutants; CI runs ~32–130 mutants/min, so the 7–8k shards are the fast ones
 * at ≤ 2 h 40 min and every new shard holds ≤ ~6.7k). The
 * `src/editor/` files are flat and split by first letter, case-sensitive; its
 * subdirs are one shard. `src/core/` is split in three: its PBT-heavy tests
 * make each mutant slow (~32/min: 6k core mutants took 3 h 4 min). `src/polka/`
 * is split by subdir (the catch-all held polka + shelf, 28k mutants, and was
 * cancelled at the 300-min job cap). A new subdir of a split dir lands in the
 * catch-all; move it into a shard when the catch-all grows past ~6k. Count
 * mutants per shard with the instrumenter (no test run) before re-balancing.
 */

/** @type {readonly { name: string, include: readonly string[] | null }[]} */
export const SHARDS = Object.freeze([
  { name: 'core', include: ['src/core/*.{ts,tsx}'] },
  {
    name: 'core-ops',
    include: ['src/core/{ops,templates,selectors,text}/**/*.{ts,tsx}'],
  },
  {
    name: 'core-pdf-print',
    include: ['src/core/{pdf,print,geometry,grid}/**/*.{ts,tsx}'],
  },
  {
    name: 'site-publish',
    include: ['src/site/**/*.{ts,tsx}', 'src/publish/**/*.{ts,tsx}'],
  },
  {
    name: 'photo-project-render-assets',
    include: [
      'src/photo/**/*.{ts,tsx}',
      'src/project/**/*.{ts,tsx}',
      'src/render/**/*.{ts,tsx}',
      'src/assets/**/*.{ts,tsx}',
    ],
  },
  { name: 'editor-A-G', include: ['src/editor/[A-G]*.{ts,tsx}'] },
  { name: 'editor-a-f', include: ['src/editor/[a-f]*.{ts,tsx}'] },
  { name: 'editor-H-Z', include: ['src/editor/[H-Z]*.{ts,tsx}'] },
  { name: 'editor-g-p', include: ['src/editor/[g-p]*.{ts,tsx}'] },
  { name: 'editor-q-z', include: ['src/editor/[q-z]*.{ts,tsx}'] },
  { name: 'editor-subdirs', include: ['src/editor/*/**/*.{ts,tsx}'] },
  {
    name: 'polka-design-masters',
    include: ['src/polka/editor/{design,masters}/**/*.{ts,tsx}'],
  },
  {
    name: 'polka-editor',
    include: [
      'src/polka/editor/*.{ts,tsx}',
      'src/polka/editor/{frame,layouts,making,missing,paper,slots,spread,state,tray}/**/*.{ts,tsx}',
    ],
  },
  {
    name: 'polka',
    include: [
      'src/polka/*.{ts,tsx}',
      'src/polka/{cover,finish,plan,preview,sample,screens,settings,shortcuts,start}/**/*.{ts,tsx}',
    ],
  },
  { name: 'rest', include: null },
])

/**
 * @param {string | undefined} raw `STRYKER_SHARD`
 * @returns {number | null} shard index, or null when unset
 */
export function parseShardIndex(raw) {
  if (raw === undefined || raw === '') return null
  const index = Number(raw)
  if (!Number.isInteger(index) || index < 0 || index >= SHARDS.length) {
    throw new Error(
      `STRYKER_SHARD must be 0..${String(SHARDS.length - 1)}, got "${raw}"`,
    )
  }
  return index
}

/**
 * @param {readonly string[]} mutate base `mutate` (includes, then `!` excludes)
 * @param {number} index
 * @returns {string[]}
 */
export function shardMutate(mutate, index) {
  const bangs = mutate.filter((p) => p.startsWith('!'))
  const own = SHARDS[index].include
  if (own !== null) return [...own, ...bangs]
  const includes = mutate.filter((p) => !p.startsWith('!'))
  const others = SHARDS.flatMap((s) => s.include ?? []).map((p) => `!${p}`)
  return [...includes, ...others, ...bangs]
}

/**
 * Stryker's `mutate` semantics: patterns in order, `!` removes.
 * @param {readonly string[]} files
 * @param {readonly string[]} patterns
 * @param {(file: string, glob: string) => boolean} matches
 * @returns {string[]}
 */
export function selectFiles(files, patterns, matches) {
  return files.filter((file) => {
    let selected = false
    for (const pattern of patterns) {
      if (pattern.startsWith('!')) {
        if (selected && matches(file, pattern.slice(1))) selected = false
      } else if (!selected && matches(file, pattern)) {
        selected = true
      }
    }
    return selected
  })
}
