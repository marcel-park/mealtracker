// The day's activity straight from Samsung Health (native plugin "SamsungHealth", see
// android/app/src/main/java/.../SamsungHealthPlugin.kt and SAMSUNG-HEALTH.md): the steps and the
// activity calories exactly as Samsung Health shows them ("Tägliche Aktivität"), workouts (also
// those added by hand) and everyday activity of phone and watch included. Android only: the
// browser and the iPhone have no Samsung Health; the data never leaves the phone.
//
// (Health Connect is not used: Samsung Health writes its activity calories there only for
// workouts, so everyday activity was missing.) What was read last today is kept in the app's
// storage, so the main view can still show it when reading fails.

import { Capacitor, registerPlugin } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'
import { localDate } from './meals.js'

const SamsungHealth = registerPlugin('SamsungHealth')

// Whether the user connected Samsung Health in the profile ("true"), and the last data read.
const CONNECTED_KEY = 'samsungHealth.connected'
const LAST_READ_KEY = 'samsungHealth.lastRead'

export const SOURCE = 'samsungHealth'

export const isSupported = () => Capacitor.getPlatform() === 'android'

// How long Samsung Health may take to answer whether it is there.
const AVAILABILITY_TIMEOUT_MS = 10000

// { status }: 'available', 'notReady' (Samsung Health missing or outdated, its developer mode
// off, no answer, or an app built without the SDK; reason says what) or 'unsupported' (browser,
// iPhone).
export async function availability() {
  if (!isSupported()) return { status: 'unsupported' }
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Samsung Health antwortet nicht.')), AVAILABILITY_TIMEOUT_MS)
  })
  try {
    const { available, reason } = await Promise.race([SamsungHealth.isAvailable(), timeout])
    return available ? { status: 'available' } : { status: 'notReady', reason }
  } catch (error) {
    return { status: 'notReady', reason: error?.message ?? String(error) }
  } finally {
    clearTimeout(timer)
  }
}

// Connected in the profile, and read access (still) granted. If the access cannot be checked,
// reading tries anyway (see readDay).
export async function isConnected() {
  if (!isSupported()) return false
  const { value } = await Preferences.get({ key: CONNECTED_KEY })
  if (value !== 'true') return false
  try {
    return (await SamsungHealth.checkAuthorization()).granted
  } catch {
    return true
  }
}

// Shows Samsung Health's permission dialog. Connected only if access was granted.
export async function connect() {
  const { granted } = await SamsungHealth.requestAuthorization()
  if (granted) await Preferences.set({ key: CONNECTED_KEY, value: 'true' })
  return granted
}

// Stops reading and forgets what was read; the permission itself stays granted in Samsung Health.
export async function disconnect() {
  await Preferences.remove({ key: CONNECTED_KEY })
  await Preferences.remove({ key: LAST_READ_KEY })
}

// A day's activity ("2026-12-15", the device's local day) as Samsung Health shows it:
// { source, day, steps, activeKcal, totalKcal (resting included, up to now), activeMinutes,
// distanceM }. Throws if Samsung Health cannot be read. Stores nothing (see readDay).
export async function read(day) {
  const result = await SamsungHealth.readDay({ date: day })
  return {
    source: SOURCE,
    day,
    steps: result.steps ?? 0,
    activeKcal: result.activeKcal ?? 0,
    totalKcal: result.totalKcal ?? null,
    activeMinutes: result.activeMinutes ?? null,
    distanceM: result.distanceM ?? null,
  }
}

// As read, and stored as the last data read if it is still that day: a read started before
// midnight must not replace today's data.
export async function readDay(day) {
  const data = await read(day)
  if (day === localDate(new Date())) {
    await Preferences.set({ key: LAST_READ_KEY, value: JSON.stringify(data) })
  }
  return data
}

// The data read last, if it is of that day; otherwise null.
export async function lastRead(day) {
  const { value } = await Preferences.get({ key: LAST_READ_KEY })
  if (!value) return null
  try {
    const data = JSON.parse(value)
    return data.day === day && data.source === SOURCE ? data : null
  } catch {
    return null
  }
}
