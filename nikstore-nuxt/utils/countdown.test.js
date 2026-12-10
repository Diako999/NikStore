import { describe, it, expect } from 'vitest'
import { timeLeft } from './countdown'

const now = Date.parse('2026-12-10T10:00:00Z')

describe('timeLeft', () => {
  it('splits the remaining time into days, hours, minutes and seconds', () => {
    expect(timeLeft('2026-12-12T12:03:04Z', now)).toEqual({ days: 2, hours: 2, minutes: 3, seconds: 4, over: false })
  })
  it('is over, never negative, once the end has passed', () => {
    expect(timeLeft('2026-12-10T09:00:00Z', now)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0, over: true })
  })
  it('is null when the offer has no end', () => {
    expect(timeLeft(null, now)).toBeNull()
  })
})
