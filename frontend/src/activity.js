// Calories earned by activity, as Health Connect reports them (Samsung Health writes the data of
// the Galaxy Watch there). Pure functions, see activity.test.js.
//
//   activityKcal = the workouts' calories + the active calories outside the workouts
//
// - A workout counts with the total calories burned that its own app wrote within its time: Samsung
//   Health writes the calories of a workout (also of one added by hand) only that way, and they are
//   what it shows for the workout. A workout of an app that writes none counts with what the plugin
//   reports for it (the active calories within its time).
// - The active calories of the day (Health Connect's total, deduplicated by the source priorities)
//   cover everything else, everyday steps included. Those within the workouts are left out, as the
//   workouts' calories cover that time, so nothing counts twice.
// Nothing is estimated from the steps: the active calories already contain them.

// Workouts can overlap (e.g. recorded by watch and phone); merged so no time counts twice.
// intervals: [{ start, end }] in ms. Returns sorted, non-overlapping intervals.
function mergeIntervals(intervals) {
  const sorted = intervals.filter((i) => i.end > i.start).sort((a, b) => a.start - b.start)
  const merged = []
  for (const interval of sorted) {
    const last = merged[merged.length - 1]
    if (last && interval.start <= last.end) last.end = Math.max(last.end, interval.end)
    else merged.push({ ...interval })
  }
  return merged
}

// The times of the workouts within the day [start, end) (ISO), merged where they overlap, as
// [{ startDate, endDate }] (ISO): where Health Connect is asked for the active calories during
// workouts (see healthConnect.readDay).
export function workoutIntervals(workouts, start, end) {
  const dayStart = Date.parse(start)
  const dayEnd = Date.parse(end)
  return mergeIntervals(
    workouts.map((w) => ({
      start: Math.max(Date.parse(w.startDate), dayStart),
      end: Math.min(Date.parse(w.endDate), dayEnd),
    })),
  ).map((i) => ({ startDate: new Date(i.start).toISOString(), endDate: new Date(i.end).toISOString() }))
}

// The sum of the entries within [startMs, endMs): an entry that lies there in part counts with
// that part of its time (its value spread evenly over it), one at a single moment if it is inside.
export function sumWithin(entries, startMs, endMs) {
  return entries.reduce((sum, entry) => {
    const from = Date.parse(entry.startDate)
    const to = Date.parse(entry.endDate)
    if (!(to > from)) return from >= startMs && from < endMs ? sum + entry.value : sum
    const overlap = Math.max(0, Math.min(to, endMs) - Math.max(from, startMs))
    return sum + (entry.value * overlap) / (to - from)
  }, 0)
}

// The kcal a workout counts with on the day [start, end) (ISO): the total calories burned its own
// app (sourceId) wrote within its time, or, if there are none, the plugin's value
// (totalEnergyBurned). A workout across midnight counts with the part within the day.
// totalCalories: [{ startDate, endDate, value, sourceId }], all of the day.
export function workoutKcal(workout, totalCalories, start, end) {
  const workoutStart = Date.parse(workout.startDate)
  const workoutEnd = Date.parse(workout.endDate)
  const from = Math.max(workoutStart, Date.parse(start))
  const to = Math.min(workoutEnd, Date.parse(end))
  if (!(to > from)) return 0
  const own = (totalCalories ?? []).filter((entry) => workout.sourceId && entry.sourceId === workout.sourceId)
  const total = sumWithin(own, from, to)
  if (total > 0) return total
  return ((workout.totalEnergyBurned ?? 0) * (to - from)) / (workoutEnd - workoutStart)
}

// Everything the main view shows of a day's activity. From Samsung Health (samsungHealth.readDay,
// source 'samsungHealth'): its steps and activity calories as they are, Samsung has already added
// workouts and everyday activity. Otherwise from what healthConnect.readDay returned:
// steps (Health Connect's total of the day), workouts, totalCalories (entries of the day), activeKcal
// (active calories of the day) and activeKcalInWorkouts (those during the workouts), start and end
// (ISO). The steps are shown and compared with the step goal; their calories are part of the
// active calories, so they add nothing themselves. activityKcal: added to the calorie target.
export function activitySummary(data) {
  if (data.source === 'samsungHealth') return { steps: data.steps ?? 0, activityKcal: data.activeKcal ?? 0 }
  const { start, end, steps, workouts, totalCalories, activeKcal, activeKcalInWorkouts } = data
  const workoutsKcal = workouts.reduce((sum, workout) => sum + workoutKcal(workout, totalCalories, start, end), 0)
  const active = activeKcal ?? 0
  const activeInWorkouts = Math.min(active, activeKcalInWorkouts ?? 0)
  const activeOutside = active - activeInWorkouts
  return {
    steps: steps ?? 0,
    workoutKcal: workoutsKcal,
    activeKcal: active,
    activeKcalInWorkouts: activeInWorkouts,
    activeKcalOutside: activeOutside,
    activityKcal: workoutsKcal + activeOutside,
  }
}
