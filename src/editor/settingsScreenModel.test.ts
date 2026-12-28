import { describe, expect, it } from 'vitest'

import { hostingCheckedWhen } from './settingsScreenModel'

describe('settingsScreenModel', () => {
  it('words the check time: today, another day, another year', () => {
    const now = new Date(2026, 10, 13, 23, 5)
    expect(
      hostingCheckedWhen(new Date(2026, 10, 13, 22, 40).getTime(), now),
    ).toBe('today at 22:40')
    expect(
      hostingCheckedWhen(new Date(2026, 10, 11, 9, 7).getTime(), now),
    ).toBe('11 Nov at 09:07')
    expect(
      hostingCheckedWhen(new Date(2025, 0, 2, 22, 40).getTime(), now),
    ).toBe('2 Jan 2025 at 22:40')
  })
})
