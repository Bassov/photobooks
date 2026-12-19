import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cli, coverageGate, kitOnlyScope, main } from './e2e-coverage-gate.mjs'

const KIT_A = String.raw`/e2e/kit-next-demo-fix-start-shortcuts\.spec\.ts$`
const KIT_B = String.raw`/e2e/kit-next-start-settings-off\.spec\.ts$:42`
const PRODUCT = String.raw`/e2e/autosave\.spec\.ts$`
const LCOV = 'SF:src/a.ts\nDA:1,1\nend_of_record\n'

describe('kitOnlyScope', () => {
  it('is true when every filter is a kit spec, with or without a line', () => {
    // Act / Assert
    expect(kitOnlyScope(`${KIT_A} ${KIT_B}`)).toBe(true)
  })

  it('is false when one filter is a product spec', () => {
    // Act / Assert
    expect(kitOnlyScope(`${KIT_A} ${PRODUCT}`)).toBe(false)
  })

  it('is false for an empty scope (the full suite has no filters)', () => {
    // Act / Assert
    expect(kitOnlyScope('  ')).toBe(false)
  })

  it('is false for a kit-named file in a subdirectory', () => {
    // Act / Assert
    expect(kitOnlyScope(String.raw`/e2e/kit-x/a\.spec\.ts$`)).toBe(false)
  })
})

describe('coverageGate', () => {
  it('passes and uploads when the lcov has records', () => {
    // Act
    const result = coverageGate({ lcov: LCOV, full: true, specs: '' })

    // Assert
    expect(result).toMatchObject({ ok: true, upload: true })
  })

  it('passes without upload on an empty lcov from a kit-only scope', () => {
    // Act
    const result = coverageGate({ lcov: '', full: false, specs: KIT_A })

    // Assert
    expect(result).toMatchObject({ ok: true, upload: false })
  })

  it('fails on an empty lcov when a product spec is in scope', () => {
    // Act
    const result = coverageGate({
      lcov: '\n',
      full: false,
      specs: `${KIT_A} ${PRODUCT}`,
    })

    // Assert
    expect(result).toMatchObject({ ok: false, upload: false })
    expect(result.reason).toContain('product specs')
  })

  it('fails on an empty lcov from the full suite even with kit filters', () => {
    // Act
    const result = coverageGate({ lcov: '', full: true, specs: KIT_A })

    // Assert
    expect(result).toMatchObject({ ok: false, upload: false })
    expect(result.reason).toContain('full suite')
  })
})

describe('main', () => {
  /** @type {string | undefined} */
  let dir

  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true })
    dir = undefined
  })

  /**
   * @param {string[]} argv
   * @returns {{ code: number, out: string[], output: string[] }}
   */
  function run(argv) {
    /** @type {string[]} */
    const out = []
    /** @type {string[]} */
    const output = []
    const code = main(argv, {
      out: (line) => out.push(line),
      output: (line) => output.push(line),
    })
    return { code, out, output }
  }

  it('reads the lcov file and writes upload=true', () => {
    // Arrange
    dir = mkdtempSync(join(tmpdir(), 'e2e-cov-gate-'))
    const lcov = join(dir, 'lcov.info')
    writeFileSync(lcov, LCOV)

    // Act
    const result = run(['--lcov', lcov, '--full', 'false', '--specs', PRODUCT])

    // Assert
    expect(result).toEqual({
      code: 0,
      out: ['e2e-coverage-gate: e2e coverage present'],
      output: ['upload=true'],
    })
  })

  it('exits 0 with upload=false for a missing lcov on a kit-only scope', () => {
    // Act
    const result = run([
      '--lcov',
      'missing/lcov.info',
      '--full',
      'false',
      '--specs',
      `${KIT_A} ${KIT_B}`,
    ])

    // Assert
    expect(result.code).toBe(0)
    expect(result.output).toEqual(['upload=false'])
    expect(result.out[0]).toContain('kit-only scope')
  })

  it('exits 1 for an empty lcov on a product scope', () => {
    // Arrange
    dir = mkdtempSync(join(tmpdir(), 'e2e-cov-gate-'))
    const lcov = join(dir, 'lcov.info')
    writeFileSync(lcov, '')

    // Act
    const result = run(['--lcov', lcov, '--full', 'false', '--specs', PRODUCT])

    // Assert
    expect(result.code).toBe(1)
    expect(result.output).toEqual(['upload=false'])
  })

  it('exits 1 when no options are given', () => {
    // Act
    const result = run([])

    // Assert
    expect(result.code).toBe(1)
  })
})

describe('cli', () => {
  /** @type {string | undefined} */
  let dir

  afterEach(() => {
    vi.restoreAllMocks()
    if (dir) rmSync(dir, { recursive: true, force: true })
    dir = undefined
  })

  it('appends upload to the --output file and logs the reason', () => {
    // Arrange
    dir = mkdtempSync(join(tmpdir(), 'e2e-cov-gate-'))
    const output = join(dir, 'github-output')
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)

    // Act
    const code = cli(['--full', 'false', '--specs', KIT_A, '--output', output])

    // Assert
    expect(code).toBe(0)
    expect(readFileSync(output, 'utf8')).toBe('upload=false\n')
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining('e2e-coverage-gate: empty e2e coverage'),
    )
  })

  it('writes no output file without --output', () => {
    // Arrange
    vi.spyOn(console, 'log').mockImplementation(() => undefined)

    // Act
    const code = cli(['--full', 'true'])

    // Assert
    expect(code).toBe(1)
  })
})
