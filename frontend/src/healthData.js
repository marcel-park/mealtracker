// What the admin view "Samsung-Health-Daten" shows of a day (see HealthDataPage): formatting, the
// day as copyable text, and moving between days. Pure functions, see healthData.test.js.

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

export const isError = (value) => value != null && typeof value === 'object' && 'error' in value

const pad = (number) => String(number).padStart(2, '0')

// The day ("YYYY-MM-DD") with what samsungHealth.read returned for it (or { error }) as plain text,
// to copy it out of the app (e.g. to compare it with Samsung Health). readAt: a Date.
export function describeDay(day, data, readAt) {
  const lines = [`Samsung Health, ${day} (gelesen ${pad(readAt.getHours())}:${pad(readAt.getMinutes())})`]
  if (isError(data)) {
    lines.push(`  nicht gelesen: ${data.error}`)
  } else {
    lines.push(
      `  Schritte: ${formatNumber(data.steps, 0)}`,
      `  Aktivitätskalorien: ${formatValue(data.activeKcal, 'kcal')}`,
      `  Gesamtkalorien: ${formatValue(data.totalKcal, 'kcal')}`,
      `  Aktive Zeit: ${formatValue(data.activeMinutes, 'min', 0)}`,
      `  Strecke: ${formatValue(data.distanceM, 'm', 0)}`,
    )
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
