import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  DOM_BY_IMPORT,
  needsDom,
  nodeTestFiles,
  suiteFiles,
} from './vitest-environments.mjs'

const roots = []

function tree(files) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'vitest-env-'))
  roots.push(root)
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true })
    writeFileSync(path.join(root, rel), text)
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true })
})

describe('needsDom', () => {
  it('keeps a pure test in node', () => {
    expect(needsDom('src/core/a.test.ts', "import { x } from './x'")).toBe(
      false,
    )
  })

  it.each([
    ['document.body'],
    ['window.innerWidth'],
    ["import { render } from '@testing-library/react'"],
    ['requestAnimationFrame(cb)'],
    ['const el: HTMLDivElement'],
    ['new ImageData(1, 1)'],
    ["import { useState } from 'react'"],
    ["import { App } from './App.tsx'"],
    ['self.onmessage'],
  ])('sends a file naming %s to the DOM', (source) => {
    expect(needsDom('src/a.test.ts', source)).toBe(true)
  })

  it('sends every .tsx test to the DOM', () => {
    expect(needsDom('src/a.test.tsx', '')).toBe(true)
  })

  it('sends a listed file to the DOM though its text is pure', () => {
    expect(needsDom(DOM_BY_IMPORT[0], '')).toBe(true)
  })

  it('does not take "itself" for self', () => {
    expect(needsDom('src/a.test.ts', 'the value itself')).toBe(false)
  })
})

describe('suiteFiles', () => {
  it('lists the files of the suite globs only, sorted', () => {
    const root = tree({
      'src/b/z.test.ts': '',
      'src/a.spec.tsx': '',
      'src/a.ts': '',
      'scripts/s.test.mjs': '',
      'scripts/s.test.ts': '',
      'uikit/src/k.test.ts': '',
      'uikit/src/k.test.tsx': '',
      'uikit/src/node_modules/m.test.ts': '',
      'other/o.test.ts': '',
    })
    expect(suiteFiles(root)).toEqual([
      'scripts/s.test.mjs',
      'src/a.spec.tsx',
      'src/b/z.test.ts',
      'uikit/src/k.test.ts',
    ])
  })

  it('returns nothing for a missing directory', () => {
    expect(suiteFiles(tree({}))).toEqual([])
  })
})

describe('the repository suite', () => {
  const repo = path.resolve(import.meta.dirname, '..')

  it('walks the same files as the tracked test globs of vite.config.ts', () => {
    const tracked = spawnSync(
      'git',
      [
        'ls-files',
        '--',
        ':(glob)src/**/*.test.ts',
        ':(glob)src/**/*.test.tsx',
        ':(glob)src/**/*.spec.ts',
        ':(glob)src/**/*.spec.tsx',
        ':(glob)scripts/**/*.test.mjs',
        ':(glob)uikit/src/**/*.test.ts',
      ],
      { cwd: repo, encoding: 'utf8' },
    )
    const listed = tracked.stdout.split('\n').filter(Boolean).sort()
    expect(listed.length).toBeGreaterThan(0)
    expect(suiteFiles(repo).filter((f) => listed.includes(f))).toEqual(listed)
  })

  it('puts in node only suite files, and every listed file stays in the DOM', () => {
    const suite = suiteFiles(repo)
    const node = nodeTestFiles(repo)
    expect(node.every((f) => suite.includes(f))).toBe(true)
    expect(node.filter((f) => DOM_BY_IMPORT.includes(f))).toEqual([])
    expect(DOM_BY_IMPORT.every((f) => suite.includes(f))).toBe(true)
  })
})

describe('nodeTestFiles', () => {
  it('keeps the files that need no DOM', () => {
    const root = tree({
      'src/pure.test.ts': 'expect(1).toBe(1)',
      'src/dom.test.ts': 'document.title',
      'src/view.test.tsx': 'expect(1).toBe(1)',
    })
    expect(nodeTestFiles(root)).toEqual(['src/pure.test.ts'])
  })
})
