import { describe, expect, it } from 'vitest'
import {
  editorKeysOff,
  editorKeysSuspended,
  suspendEditorKeys,
} from './editorKeysGate'

describe('editorKeysGate', () => {
  it('suspends until every holder resumes; a second resume is a no-op', () => {
    expect(editorKeysSuspended()).toBe(false)
    const a = suspendEditorKeys()
    const b = suspendEditorKeys()
    expect(editorKeysSuspended()).toBe(true)
    a()
    a()
    expect(editorKeysSuspended()).toBe(true)
    b()
    expect(editorKeysSuspended()).toBe(false)
  })

  it('editor keys are off while suspended or while a modal layer is up', () => {
    expect(editorKeysOff()).toBe(false)
    const resume = suspendEditorKeys()
    expect(editorKeysOff()).toBe(true)
    resume()
    const layer = document.createElement('div')
    layer.setAttribute('aria-modal', 'false')
    document.body.append(layer)
    expect(editorKeysOff()).toBe(false)
    layer.setAttribute('aria-modal', 'true')
    expect(editorKeysOff()).toBe(true)
    // a modal layer is not a suspension: pointer paths keep reading the counter alone
    expect(editorKeysSuspended()).toBe(false)
    layer.remove()
    expect(editorKeysOff()).toBe(false)
  })
})
