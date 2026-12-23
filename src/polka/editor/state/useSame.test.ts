import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { sameItems, useSame } from './useSame'

describe('sameItems', () => {
  it('the same length and each item the same own fields', () => {
    expect(sameItems([{ a: 1, b: 'x' }], [{ a: 1, b: 'x' }])).toBe(true)
    expect(sameItems([], [])).toBe(true)
  })

  it('a field apart, a field more or less, or another length: not the same', () => {
    expect(sameItems([{ a: 1 }], [{ a: 2 }])).toBe(false)
    expect(sameItems([{ a: 1 }], [{ a: 1, b: 2 }])).toBe(false)
    expect(sameItems([{ a: 1, b: 2 }], [{ a: 1 }])).toBe(false)
    expect(sameItems([{ a: 1 }], [{ a: 1 }, { a: 1 }])).toBe(false)
    expect(sameItems([{ a: 1 }, { a: 1 }], [{ a: 1 }])).toBe(false)
  })

  it('fields are compared by identity, NaN equal to itself', () => {
    expect(sameItems([{ a: {} }], [{ a: {} }])).toBe(false)
    expect(sameItems([{ a: Number.NaN }], [{ a: Number.NaN }])).toBe(true)
  })
})

describe('useSame', () => {
  it('keeps the first value while the next ones read the same', () => {
    const first = [{ id: 'a' }]
    const { result, rerender } = renderHook(
      ({ value }) => useSame(value, sameItems),
      { initialProps: { value: first } },
    )
    rerender({ value: [{ id: 'a' }] })
    expect(result.current).toBe(first)
  })

  it('takes a value that reads apart, and keeps that one after', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useSame(value, sameItems),
      { initialProps: { value: [{ id: 'a' }] } },
    )
    const next = [{ id: 'b' }]
    rerender({ value: next })
    expect(result.current).toBe(next)
    rerender({ value: [{ id: 'b' }] })
    expect(result.current).toBe(next)
  })
})
