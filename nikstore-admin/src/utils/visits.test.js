import { describe, it, expect } from 'vitest'
import { chartBars, changeVsYesterday, dayLabel } from './visits'

describe('chartBars', () => {
  it('scales heights to the busiest day and keeps tiny non-zero days visible', () => {
    const bars = chartBars([
      { day: '2026-12-01', visitors: 0, views: 0 },
      { day: '2026-12-02', visitors: 1, views: 3 },
      { day: '2026-12-03', visitors: 200, views: 500 },
    ])
    expect(bars.map((b) => b.height)).toEqual([0, 4, 100])
  })

  it('handles an empty or all-zero series', () => {
    expect(chartBars([])).toEqual([])
    expect(chartBars([{ day: '2026-12-01', visitors: 0, views: 0 }])[0].height).toBe(0)
  })
})

describe('changeVsYesterday', () => {
  it('shows direction and Persian digits', () => {
    expect(changeVsYesterday(15, 10)).toBe('+۵۰٪')
    expect(changeVsYesterday(5, 10)).toBe('−۵۰٪')
    expect(changeVsYesterday(10, 10)).toBe('٪۰')
  })
  it('is blank when yesterday had no visitors', () => {
    expect(changeVsYesterday(5, 0)).toBe('')
  })
})

describe('dayLabel', () => {
  it('formats in the Persian calendar', () => {
    // 2026-12-28 is 7 Dey 1405
    expect(dayLabel('2026-12-28', { month: 'long', day: 'numeric' })).toContain('دی')
  })
})
