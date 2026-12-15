import { describe, expect, it } from 'vitest'
import { activitySummary } from './activity.js'

describe('activitySummary', () => {
  it('takes steps and activity calories from Samsung Health as they are', () => {
    const data = { source: 'samsungHealth', day: '2026-12-15', steps: 3008, activeKcal: 170, totalKcal: 900 }
    expect(activitySummary(data)).toEqual({ steps: 3008, activityKcal: 170 })
  })

  it('counts missing values as 0', () => {
    expect(activitySummary({ day: '2026-12-15' })).toEqual({ steps: 0, activityKcal: 0 })
  })
})
