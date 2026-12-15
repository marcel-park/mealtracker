import { describe, expect, it } from 'vitest'
import { dayLabel, describeDay, formatValue, isError, shiftDay } from './healthData.js'

describe('describeDay', () => {
  const readAt = new Date(2026, 11, 15, 12, 5)

  it('lists what Samsung Health returned', () => {
    const data = { steps: 3008, activeKcal: 170.4, totalKcal: 900, activeMinutes: 41, distanceM: 2100 }
    const text = describeDay('2026-12-15', data, readAt)
    expect(text).toContain('Samsung Health, 2026-12-15 (gelesen 12:05)')
    expect(text).toContain('Schritte: 3.008')
    expect(text).toContain('Aktivitätskalorien: 170,4 kcal')
    expect(text).toContain('Strecke: 2.100 m')
  })

  it('says why nothing was read', () => {
    expect(describeDay('2026-12-15', { error: '2003: could not get policy' }, readAt)).toContain(
      'nicht gelesen: 2003: could not get policy',
    )
  })
})

describe('helpers', () => {
  it('formats numbers the German way', () => {
    expect(formatValue(1234.56, 'kcal')).toBe('1.234,6 kcal')
    expect(formatValue(null, 'kcal')).toBe('–')
  })

  it('tells errors from data', () => {
    expect(isError({ error: 'x' })).toBe(true)
    expect(isError({ steps: 1 })).toBe(false)
    expect(isError(null)).toBe(false)
  })
})

describe('days', () => {
  it('moves across month and year ends', () => {
    expect(shiftDay('2026-11-30', 1)).toBe('2026-12-01')
    expect(shiftDay('2027-01-01', -1)).toBe('2026-12-31')
  })

  it('names today and yesterday, other days with their date', () => {
    expect(dayLabel('2026-11-17', '2026-11-17')).toBe('Heute')
    expect(dayLabel('2026-11-16', '2026-11-17')).toBe('Gestern')
    expect(dayLabel('2026-11-15', '2026-11-17')).toBe('So., 15.11.2026')
  })
})
