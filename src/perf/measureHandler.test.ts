import { afterEach, describe, expect, it } from 'vitest'
import {
  HANDLER_SAMPLE_CAPACITY,
  assertHandlerP95WithinBudget,
  clearHandlerMeasures,
  getHandlerMeasureDurations,
  measureHandler,
  measureHandlerSync,
} from './measureHandler'

describe('measureHandler', () => {
  afterEach(() => {
    clearHandlerMeasures()
  })

  it('records a measure for the label', async () => {
    const result = await measureHandler('open-photo', () => 42)
    expect(result).toBe(42)
    const durations = getHandlerMeasureDurations('open-photo')
    expect(durations.length).toBe(1)
    expect(durations[0]).toBeGreaterThanOrEqual(0)
    assertHandlerP95WithinBudget('open-photo', 1000)
  })

  it('records a sync kickoff measure without awaiting work', () => {
    const pending = measureHandlerSync('open-photo', () =>
      Promise.resolve('ok'),
    )
    expect(pending).toBeInstanceOf(Promise)
    const durations = getHandlerMeasureDurations('open-photo')
    expect(durations.length).toBe(1)
    assertHandlerP95WithinBudget('open-photo', 50)
  })

  it('keeps the performance timeline bounded over 1,000 handler calls', () => {
    for (let move = 0; move < 1000; move += 1) {
      measureHandlerSync('frame-gesture', () => move)
    }
    expect(performance.getEntriesByType('measure').length).toBeLessThanOrEqual(
      1,
    )
    expect(performance.getEntriesByType('mark')).toHaveLength(0)
    const durations = getHandlerMeasureDurations('frame-gesture')
    expect(durations).toHaveLength(HANDLER_SAMPLE_CAPACITY)
    assertHandlerP95WithinBudget('frame-gesture', 1000)
  })

  it('clears one label or every label', async () => {
    measureHandlerSync('wheel-zoom', () => undefined)
    await measureHandler('dragover', () => undefined)
    clearHandlerMeasures('wheel-zoom')
    expect(getHandlerMeasureDurations('wheel-zoom')).toHaveLength(0)
    expect(getHandlerMeasureDurations('dragover')).toHaveLength(1)
    clearHandlerMeasures()
    expect(getHandlerMeasureDurations('dragover')).toHaveLength(0)
  })

  it('throws when p95 exceeds the budget', () => {
    measureHandlerSync('straighten', () => undefined)
    expect(() => {
      assertHandlerP95WithinBudget('straighten', -1)
    }).toThrow(/p95 .* exceeds budget -1ms/)
  })

  it('throws when asserting without measures', () => {
    expect(() => {
      assertHandlerP95WithinBudget('missing')
    }).toThrow(/No performance.measure/)
  })
})
