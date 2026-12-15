// What the main view shows of a day's activity, from samsungHealth.readDay. Pure, see
// activity.test.js.
//
// Steps and activity calories are taken as Samsung Health shows them ("Tägliche Aktivität"):
// Samsung Health has already added up workouts (also those added by hand) and everyday activity
// of phone and watch, without counting a time twice. Nothing is estimated here.
// steps: all steps of the day. activityKcal: added to the calorie target.
export function activitySummary(data) {
  return { steps: data.steps ?? 0, activityKcal: data.activeKcal ?? 0 }
}
