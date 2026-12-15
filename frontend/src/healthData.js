// What the admin view "Health-Connect-Daten" shows of what healthConnect.readAll returned: every
// type with its entries per source, the workouts with the calories around them, and how the main
// view gets its activity calories from that. Pure functions, see healthData.test.js.

import { activitySummary, sumWithin, workoutKcal } from './activity.js'

export { sumWithin }

// kind 'sum': entries add up (steps, kcal, minutes); 'level': each entry is a measurement
// (resting heart rate, weight), shown as lowest, average and highest.
export const TYPE_INFO = {
  steps: { label: 'Schritte', unit: '', kind: 'sum' },
  distance: { label: 'Strecke', unit: 'm', kind: 'sum' },
  calories: { label: 'Aktiv verbrannte Kalorien', unit: 'kcal', kind: 'sum' },
  totalCalories: { label: 'Insgesamt verbrannte Kalorien', unit: 'kcal', kind: 'sum' },
  basalCalories: { label: 'Grundumsatz', unit: 'kcal/Tag', kind: 'level' },
  flightsClimbed: { label: 'Etagen', unit: '', kind: 'sum' },
  workouts: { label: 'Workouts', unit: '', kind: 'sum' },
  restingHeartRate: { label: 'Ruhepuls', unit: 'bpm', kind: 'level' },
  heartRateVariability: { label: 'Herzfrequenzvariabilität', unit: 'ms', kind: 'level' },
  vo2Max: { label: 'VO2max', unit: 'ml/kg/min', kind: 'level' },
  respiratoryRate: { label: 'Atemfrequenz', unit: '/min', kind: 'level' },
  oxygenSaturation: { label: 'Sauerstoffsättigung', unit: '%', kind: 'level' },
  sleep: { label: 'Schlaf', unit: 'min', kind: 'sum' },
  mindfulness: { label: 'Achtsamkeit', unit: 'min', kind: 'sum' },
  weight: { label: 'Gewicht', unit: 'kg', kind: 'level' },
  height: { label: 'Größe', unit: 'cm', kind: 'level' },
  bodyFat: { label: 'Körperfett', unit: '%', kind: 'level' },
  bodyTemperature: { label: 'Körpertemperatur', unit: '°C', kind: 'level' },
  basalBodyTemperature: { label: 'Basaltemperatur', unit: '°C', kind: 'level' },
  bloodPressure: { label: 'Blutdruck', unit: 'mmHg', kind: 'level' },
  bloodGlucose: { label: 'Blutzucker', unit: 'mg/dl', kind: 'level' },
  dietaryWater: { label: 'Getrunken', unit: 'l', kind: 'sum' },
  dietaryEnergyConsumed: { label: 'Ernährung', unit: 'kcal', kind: 'sum' },
}

// The sections of the view, in this order (workouts have their own).
export const TYPE_GROUPS = [
  { title: 'Aktivität und Energie', types: ['steps', 'distance', 'calories', 'totalCalories', 'basalCalories', 'flightsClimbed'] },
  {
    title: 'Herz und Atmung',
    types: ['restingHeartRate', 'heartRateVariability', 'vo2Max', 'respiratoryRate', 'oxygenSaturation'],
  },
  { title: 'Schlaf und Achtsamkeit', types: ['sleep', 'mindfulness'] },
  {
    title: 'Körper',
    types: ['weight', 'height', 'bodyFat', 'bodyTemperature', 'basalBodyTemperature', 'bloodPressure', 'bloodGlucose'],
  },
  { title: 'Ernährung', types: ['dietaryWater', 'dietaryEnergyConsumed'] },
]

const LOCALE = 'de-DE'

// A number in German notation, at most `digits` decimals; '–' for none.
export function formatNumber(value, digits = 1) {
  if (value == null || Number.isNaN(value)) return '–'
  return value.toLocaleString(LOCALE, { maximumFractionDigits: digits })
}

export function formatValue(value, unit, digits = 1) {
  const number = formatNumber(value, digits)
  return unit && number !== '–' ? `${number} ${unit}` : number
}

// What wrote an entry: the device (if Health Connect knows it) or the app, its package and the
// kind of device, as far as known. Entries of one source have the same label.
export function sourceLabel(entry) {
  const parts = [entry.sourceName, entry.sourceId, entry.deviceType].filter(Boolean)
  return [...new Set(parts)].join(' · ') || 'unbekannte Quelle'
}

const pad = (number) => String(number).padStart(2, '0')

// "08:15" for a time on `day` (local "2026-11-14"), "13.11. 23:40" for one on another day.
function timeOf(iso, day) {
  const date = new Date(iso)
  const clock = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  const local = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return local === day ? clock : `${pad(date.getDate())}.${pad(date.getMonth() + 1)}. ${clock}`
}

// "08:15–08:45", or "08:15" for a measurement at one moment.
export function timeRange(startIso, endIso, day) {
  const start = timeOf(startIso, day)
  return !endIso || Date.parse(endIso) === Date.parse(startIso) ? start : `${start}–${timeOf(endIso, day)}`
}

// The entries of one type per source, most entries first: count, and the sum (kind 'sum') or the
// lowest, average and highest value (kind 'level').
export function summarizeBySource(entries, kind) {
  const bySource = new Map()
  for (const entry of entries) {
    const source = sourceLabel(entry)
    if (!bySource.has(source)) bySource.set(source, [])
    bySource.get(source).push(entry.value)
  }
  return [...bySource]
    .map(([source, values]) => {
      const sum = values.reduce((total, value) => total + value, 0)
      return kind === 'sum'
        ? { source, count: values.length, sum }
        : { source, count: values.length, min: Math.min(...values), max: Math.max(...values), average: sum / values.length }
    })
    .sort((a, b) => b.count - a.count || a.source.localeCompare(b.source))
}

// Per workout: its type, time, minutes, source, the kcal it counts with in the main view (see
// activity.workoutKcal, on the day [start, end), ISO), the kcal the plugin reports for it, and the
// active and total calories within its time, of all sources (null if those could not be read).
export function workoutRows(workouts, entries, start, end) {
  const totalCalories = Array.isArray(entries.totalCalories) ? entries.totalCalories : []
  return workouts.map((workout) => {
    const from = Date.parse(workout.startDate)
    const to = Date.parse(workout.endDate)
    const within = (type) => (Array.isArray(entries[type]) ? sumWithin(entries[type], from, to) : null)
    return {
      workoutType: workout.workoutType,
      startDate: workout.startDate,
      endDate: workout.endDate,
      minutes: (to - from) / 60000,
      source: sourceLabel(workout),
      countedKcal: workoutKcal(workout, totalCalories, start, end),
      pluginKcal: workout.totalEnergyBurned ?? null,
      activeKcal: within('calories'),
      totalKcal: within('totalCalories'),
    }
  })
}

// How the main view gets the day's activity calories (see activity.js), step by step: the steps
// (shown only), the workouts' kcal, the active calories of the day, those during the workouts and
// outside them, and the sum. null without data.
export function activityCalculation(activity) {
  if (!activity || activity.error) return null
  return activitySummary(activity)
}

export const isError = (value) => value != null && !Array.isArray(value) && typeof value === 'object' && 'error' in value

// An entry as one line: time, value (blood pressure as systolic/diastolic) and, if asked, source.
export function entryLine(entry, type, day, withSource = false) {
  const { unit, kind } = TYPE_INFO[type]
  const value =
    type === 'bloodPressure' && entry.systolic != null
      ? `${formatNumber(entry.systolic, 0)}/${formatNumber(entry.diastolic, 0)} mmHg`
      : formatValue(entry.value, unit, kind === 'sum' ? 1 : 2)
  const line = `${timeRange(entry.startDate, entry.endDate, day)}  ${value}`
  return withSource ? `${line}  (${sourceLabel(entry)})` : line
}

export function summaryLine(summary, unit) {
  if ('sum' in summary) return `${summary.source}: ${summary.count} Einträge, zusammen ${formatValue(summary.sum, unit)}`
  return (
    `${summary.source}: ${summary.count} Einträge, ${formatValue(summary.min, unit)} bis ` +
    `${formatValue(summary.max, unit)}, Mittel ${formatValue(summary.average, unit)}`
  )
}

// Entries per type in the copied text at most, so the text stays manageable.
export const COPIED_ENTRIES = 1000

// Everything as plain text, to copy it out of the app (e.g. into a bug report).
export function describeAll(data) {
  const { day } = data
  const lines = [`Health Connect, ${day} (gelesen ${timeRange(data.readAt, null, day)})`]
  lines.push(
    isError(data.access)
      ? `Zugriff: Fehler: ${data.access.error}`
      : `Zugriff auf ${data.access.length} von ${Object.keys(TYPE_INFO).length} Datenarten`,
  )

  if (data.samsung) {
    lines.push('', 'Samsung Health direkt:')
    if (isError(data.samsung)) lines.push(`  nicht gelesen: ${data.samsung.error}`)
    else {
      lines.push(
        `  Schritte ${formatNumber(data.samsung.steps, 0)}, Aktivitätskalorien ${formatValue(data.samsung.activeKcal, 'kcal')}, Gesamtkalorien bis jetzt ${formatValue(data.samsung.totalKcal, 'kcal')}`,
        `  Aktive Zeit ${formatValue(data.samsung.activeMinutes, 'min', 0)}, Strecke ${formatValue(data.samsung.distanceM, 'm', 0)}`,
      )
    }
  }

  const calculation = activityCalculation(data.activity)
  lines.push('', 'Rechnung mit Health Connect:')
  if (!calculation) lines.push(`  nicht gelesen: ${data.activity?.error ?? 'keine Daten'}`)
  else {
    lines.push(
      `  Schritte ${formatNumber(calculation.steps, 0)} (ohne eigene kcal, stecken in den aktiven Kalorien)`,
      `  Aktiv verbrannt ${formatValue(calculation.activeKcal, 'kcal')}, davon in Workouts ${formatValue(calculation.activeKcalInWorkouts, 'kcal')}, außerhalb ${formatValue(calculation.activeKcalOutside, 'kcal')}`,
      `  Workouts ${formatValue(calculation.workoutKcal, 'kcal')} + aktiv außerhalb ${formatValue(calculation.activeKcalOutside, 'kcal')} = ${formatValue(calculation.activityKcal, 'kcal')}`,
    )
  }

  lines.push('', 'Health Connect gesamt (bereinigt nach Datenquellen-Priorität):')
  for (const [type, total] of Object.entries(data.totals)) {
    const { label, unit } = TYPE_INFO[type]
    lines.push(`  ${label}: ${isError(total) ? `Fehler: ${total.error}` : formatValue(total, unit)}`)
  }

  lines.push('', 'Workouts:')
  if (isError(data.workouts)) lines.push(`  Fehler: ${data.workouts.error}`)
  else if (data.workouts.length === 0) lines.push('  keine')
  else {
    for (const row of workoutRows(data.workouts, data.entries, data.start, data.end)) {
      lines.push(
        `  ${timeRange(row.startDate, row.endDate, day)} ${row.workoutType} (${formatNumber(row.minutes, 0)} min, ${row.source})`,
        `    zählt ${formatValue(row.countedKcal, 'kcal')}, Plugin ${formatValue(row.pluginKcal, 'kcal')}, aktiv darin ${formatValue(row.activeKcal, 'kcal')}, insgesamt darin ${formatValue(row.totalKcal, 'kcal')}`,
      )
    }
  }

  for (const group of TYPE_GROUPS) {
    lines.push('', `${group.title}:`)
    for (const type of group.types) {
      const { label, unit, kind } = TYPE_INFO[type]
      const entries = data.entries[type]
      if (entries == null) continue
      if (isError(entries)) {
        lines.push(`  ${label}: Fehler: ${entries.error}`)
        continue
      }
      if (entries.length === 0) {
        lines.push(`  ${label}: keine Einträge`)
        continue
      }
      const more = data.truncated.includes(type) ? ' (nur die ersten, es gibt mehr)' : ''
      lines.push(`  ${label}: ${entries.length} Einträge${more}`)
      for (const summary of summarizeBySource(entries, kind)) lines.push(`    ${summaryLine(summary, unit)}`)
      for (const entry of entries.slice(0, COPIED_ENTRIES)) lines.push(`      ${entryLine(entry, type, day, true)}`)
      if (entries.length > COPIED_ENTRIES) lines.push(`      … ${entries.length - COPIED_ENTRIES} weitere`)
    }
  }
  return lines.join('\n')
}


// The day `days` days after `day` ("YYYY-MM-DD"; negative: before).
export function shiftDay(day, days) {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, date + days)).toISOString().slice(0, 10)
}

// "Heute", "Gestern" or e.g. "Mo., 16.11.2026".
export function dayLabel(day, today) {
  if (day === today) return 'Heute'
  if (day === shiftDay(today, -1)) return 'Gestern'
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year, month - 1, date).toLocaleDateString(LOCALE, {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}
