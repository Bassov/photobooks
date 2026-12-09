// The frozen old kit (switch-archive-freeze, Spec switch §2.2): uikit/next/public/archive/ holds the
// old kit's build byte for byte plus its PHOTO-CREDITS.md. Nothing in it is ever edited; the list
// scripts/kit-archive.files.json pins every file's size and sha256.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = process.cwd()
const ARCHIVE = join(ROOT, 'uikit', 'next', 'public', 'archive')
const LIST = JSON.parse(
  readFileSync(join(ROOT, 'scripts', 'kit-archive.files.json'), 'utf8'),
)

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  )
}

const onDisk = walk(ARCHIVE)
  .map((p) => relative(ARCHIVE, p).split('\\').join('/'))
  .sort()

describe('kit archive', () => {
  it('lists 57 files, sorted, 12,925,554 bytes in all', () => {
    const files = LIST.map((r) => r.file)
    expect(files).toHaveLength(57)
    expect(files).toEqual([...files].sort())
    expect(LIST.reduce((sum, r) => sum + r.bytes, 0)).toBe(12925554)
  })

  it('holds exactly the listed files', () => {
    expect(onDisk).toEqual(LIST.map((r) => r.file))
  })

  it.each(LIST)(
    '$file keeps its size and sha256',
    ({ file, bytes, sha256 }) => {
      const buf = readFileSync(join(ARCHIVE, file))
      expect(buf.length).toBe(bytes)
      expect(createHash('sha256').update(buf).digest('hex')).toBe(sha256)
    },
  )

  it('index.html loads its assets relatively, never from the site root', () => {
    const html = readFileSync(join(ARCHIVE, 'index.html'), 'utf8')
    expect(html).toContain('./assets/kit.js')
    expect(html).toContain('./assets/style.css')
    expect(html).not.toContain('src="/')
    expect(html).not.toContain('href="/')
  })
})
