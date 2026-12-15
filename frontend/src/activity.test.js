import { describe, expect, it } from 'vitest'
import { activitySummary, sumWithin, workoutIntervals, workoutKcal } from './activity.js'

const SHEALTH = 'com.sec.android.app.shealth'
const at = (hour, minute = 0) => new Date(Date.UTC(2026, 11, 14, hour, minute)).toISOString()
const day = { start: at(0), end: new Date(Date.UTC(2026, 11, 15)).toISOString() }

const workout = (from, to, plugin, sourceId = SHEALTH) => ({ startDate: from, endDate: to, totalEnergyBurned: plugin, sourceId })
const total = (from, to, value, sourceId = SHEALTH) => ({ startDate: from, endDate: to, value, sourceId })

describe('sumWithin', () => {
  it('counts entries in part with the share of their time in the range', () => {
    const entries = [total(at(8), at(10), 200), total(at(12), at(12), 5), total(at(20), at(21), 50)]
    expect(sumWithin(entries, Date.parse(at(9)), Date.parse(at(13)))).toBe(105)
  })
})

describe('workoutIntervals', () => {
  it('merges overlapping workouts and cuts them to the day', () => {
    const workouts = [
      workout(at(7), at(7, 30)),
      workout(at(7, 15), at(7, 45)),
      workout(new Date(Date.UTC(2026, 11, 13, 23)).toISOString(), at(0, 30)),
    ]
    expect(workoutIntervals(workouts, day.start, day.end)).toEqual([
      { startDate: at(0), endDate: at(0, 30) },
      { startDate: at(7), endDate: at(7, 45) },
    ])
  })
})

describe('workoutKcal', () => {
  it('counts the total calories its own app wrote within its time', () => {
    const totals = [total(at(17, 49), at(19, 26), 521.9), total(at(17, 49), at(19, 26), 2000, 'other.app')]
    expect(workoutKcal(workout(at(17, 49), at(19, 26), 12.2), totals, day.start, day.end)).toBeCloseTo(521.9, 6)
  })

  it('counts the plugin value if its app wrote no total calories', () => {
    expect(workoutKcal(workout(at(8), at(9), 350, 'other.app'), [total(at(8), at(9), 600)], day.start, day.end)).toBe(350)
    expect(workoutKcal({ startDate: at(8), endDate: at(9) }, [], day.start, day.end)).toBe(0)
  })

  it('counts a workout across midnight with the part within the day', () => {
    const from = new Date(Date.UTC(2026, 11, 13, 23, 30)).toISOString()
    expect(workoutKcal(workout(from, at(0, 30), 3), [total(from, at(0, 30), 300)], day.start, day.end)).toBeCloseTo(150, 6)
    expect(workoutKcal(workout(from, at(0, 30), 300, null), [], day.start, day.end)).toBeCloseTo(150, 6)
  })
})

describe('activitySummary', () => {
  it('adds the workouts and the active calories outside them (14 Dec 2026)', () => {
    const summary = activitySummary({
      ...day,
      steps: 20550,
      workouts: [workout(at(17, 49), at(19, 26), 12.2), workout(at(19, 41), at(21, 19), 21.3)],
      totalCalories: [total(at(17, 49), at(19, 26), 521.9), total(at(19, 41), at(21, 19), 390)],
      activeKcal: 369,
      activeKcalInWorkouts: 33.5,
    })
    expect(summary.steps).toBe(20550)
    expect(summary.workoutKcal).toBeCloseTo(911.9, 6)
    expect(summary.activeKcalOutside).toBeCloseTo(335.5, 6)
    expect(summary.activityKcal).toBeCloseTo(1247.4, 6)
  })

  it('counts only the active calories without workouts', () => {
    const summary = activitySummary({ ...day, steps: 0, workouts: [], totalCalories: [], activeKcal: 289, activeKcalInWorkouts: 0 })
    expect(summary.activityKcal).toBe(289)
  })

  it('is 0 for data without calories', () => {
    expect(activitySummary({ ...day, workouts: [] })).toMatchObject({ steps: 0, activityKcal: 0 })
  })

  it('takes steps and activity calories from Samsung Health as they are', () => {
    const summary = activitySummary({ source: 'samsungHealth', day: '2026-12-15', steps: 3008, activeKcal: 170, totalKcal: 900 })
    expect(summary).toEqual({ steps: 3008, activityKcal: 170 })
  })
})
