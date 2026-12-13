import { PERF_BUDGETS } from './budgets'
import { percentile } from './percentile'

const MEASURE_PREFIX = 'photobooks-handler:'

function handlerMeasureName(label: string): string {
  return `${MEASURE_PREFIX}${label}`
}

/**
 * Newest durations kept per label. Hot handlers (pointer move, drag-over,
 * wheel) run all session long; the timeline entry is cleared at once and
 * only this ring keeps the samples the perf gates read.
 */
export const HANDLER_SAMPLE_CAPACITY = 512

const samples = new Map<string, number[]>()

function endMeasure(name: string, startMark: string, endMark: string): void {
  performance.mark(endMark)
  try {
    const entry = performance.measure(name, startMark, endMark)
    const ring = samples.get(name) ?? []
    ring.push(entry.duration)
    if (ring.length > HANDLER_SAMPLE_CAPACITY) {
      ring.shift()
    }
    samples.set(name, ring)
  } catch {
    // Marks may be cleared by scenario clear; ignore measure failures.
  }
  performance.clearMeasures(name)
  performance.clearMarks(startMark)
  performance.clearMarks(endMark)
}

/**
 * Runs sync `fn` under `performance.measure` (`photobooks-handler:<label>`).
 * Use for hot-path kickoffs that must not include awaited worker/IO time.
 */
export function measureHandlerSync<T>(label: string, fn: () => T): T {
  const name = handlerMeasureName(label)
  const startMark = `${name}-start`
  const endMark = `${name}-end`
  performance.mark(startMark)
  try {
    return fn()
  } finally {
    endMeasure(name, startMark, endMark)
  }
}

/**
 * Runs `fn` under `performance.measure`, awaiting promises.
 * Prefer `measureHandlerSync` for kickoffs that must stay under the handler p95 budget.
 */
export async function measureHandler<T>(
  label: string,
  fn: () => T | Promise<T>,
): Promise<T> {
  const name = handlerMeasureName(label)
  const startMark = `${name}-start`
  const endMark = `${name}-end`
  performance.mark(startMark)
  try {
    return await fn()
  } finally {
    endMeasure(name, startMark, endMark)
  }
}

export function getHandlerMeasureDurations(label: string): number[] {
  return [...(samples.get(handlerMeasureName(label)) ?? [])]
}

export function clearHandlerMeasures(label?: string): void {
  if (label) {
    samples.delete(handlerMeasureName(label))
    return
  }
  samples.clear()
}

export function assertHandlerP95WithinBudget(
  label: string,
  budgetMs: number = PERF_BUDGETS.handlerP95Ms,
): void {
  const durations = getHandlerMeasureDurations(label)
  if (durations.length === 0) {
    throw new Error(
      `No performance.measure entries for ${handlerMeasureName(label)}`,
    )
  }
  const p95 = percentile(durations, 95)
  if (p95 > budgetMs) {
    throw new Error(
      `Handler ${label} p95 ${String(p95)}ms exceeds budget ${String(budgetMs)}ms`,
    )
  }
}
