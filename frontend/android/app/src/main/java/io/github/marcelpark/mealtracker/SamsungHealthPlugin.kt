package io.github.marcelpark.mealtracker

import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.samsung.android.sdk.health.data.HealthDataService
import com.samsung.android.sdk.health.data.HealthDataStore
import com.samsung.android.sdk.health.data.error.ResolvablePlatformException
import com.samsung.android.sdk.health.data.permission.AccessType
import com.samsung.android.sdk.health.data.permission.Permission
import com.samsung.android.sdk.health.data.request.DataType
import com.samsung.android.sdk.health.data.request.DataTypes
import com.samsung.android.sdk.health.data.request.LocalTimeFilter
import java.time.Duration
import java.time.LocalDate
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

/**
 * The day's activity as Samsung Health itself shows it ("Tägliche Aktivität"), read with the
 * Samsung Health Data SDK (app/libs/samsung-health-data-api-*.aar, from developer.samsung.com).
 * Unlike Health Connect (where Samsung Health writes activity calories only for workouts), this
 * has Samsung's own activity calories: workouts (also those added by hand) and everyday activity,
 * from phone and watch without overlaps.
 *
 * Reading needs Samsung Health's developer mode ("Developer Mode for Data Read", see
 * frontend/SAMSUNG-HEALTH.md) as long as the app is not a registered Samsung partner.
 *
 * Used from JavaScript as plugin "SamsungHealth", see src/samsungHealth.js.
 */
@CapacitorPlugin(name = "SamsungHealth")
class SamsungHealthPlugin : Plugin() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    private val store: HealthDataStore by lazy { HealthDataService.getStore(context.applicationContext) }

    private val permissions = setOf(
        Permission.of(DataTypes.ACTIVITY_SUMMARY, AccessType.READ),
        Permission.of(DataTypes.STEPS, AccessType.READ),
    )

    override fun handleOnDestroy() {
        scope.cancel()
    }

    /** { available, reason? }: false if Samsung Health is missing, outdated or not ready. */
    @PluginMethod
    fun isAvailable(call: PluginCall) = perform(call) {
        try {
            store.getGrantedPermissions(permissions)
            JSObject().put("available", true)
        } catch (error: ResolvablePlatformException) {
            JSObject().put("available", false).put("reason", error.message ?: error.toString())
        }
    }

    /** { granted }: whether read access to all data the app reads is granted. */
    @PluginMethod
    fun checkAuthorization(call: PluginCall) = perform(call) {
        JSObject().put("granted", store.getGrantedPermissions(permissions).containsAll(permissions))
    }

    /**
     * Shows Samsung Health's permission dialog; { granted } as checkAuthorization. If Samsung Health
     * has to be installed or updated first, opens that instead and fails.
     */
    @PluginMethod
    fun requestAuthorization(call: PluginCall) = perform(call) {
        val current = activity
        try {
            store.requestPermissions(permissions, current)
        } catch (error: ResolvablePlatformException) {
            if (error.hasResolution) error.resolve(current)
            throw error
        }
        JSObject().put("granted", store.getGrantedPermissions(permissions).containsAll(permissions))
    }

    /**
     * The activity of a local day (date "2026-12-15"): steps, activeKcal (Samsung's
     * "Aktivitätskalorien"), totalKcal (calories burned in all, resting included, up to now),
     * activeMinutes and distanceM.
     */
    @PluginMethod
    fun readDay(call: PluginCall) = perform(call) {
        val date = call.getString("date") ?: throw IllegalArgumentException("date fehlt")
        val day = LocalDate.parse(date)
        val filter = LocalTimeFilter.of(day.atStartOfDay(), day.plusDays(1).atStartOfDay())

        val steps = store.aggregateData(
            DataType.StepsType.TOTAL.requestBuilder.setLocalTimeFilter(filter).build(),
        ).dataList.map { it.value }
        val activeKcal = store.aggregateData(
            DataType.ActivitySummaryType.TOTAL_ACTIVE_CALORIES_BURNED.requestBuilder.setLocalTimeFilter(filter).build(),
        ).dataList.map { it.value }
        val totalKcal = store.aggregateData(
            DataType.ActivitySummaryType.TOTAL_CALORIES_BURNED.requestBuilder.setLocalTimeFilter(filter).build(),
        ).dataList.map { it.value }
        val activeTime = store.aggregateData(
            DataType.ActivitySummaryType.TOTAL_ACTIVE_TIME.requestBuilder.setLocalTimeFilter(filter).build(),
        ).dataList.map { it.value }
        val distance = store.aggregateData(
            DataType.ActivitySummaryType.TOTAL_DISTANCE.requestBuilder.setLocalTimeFilter(filter).build(),
        ).dataList.map { it.value }

        JSObject()
            .put("date", date)
            .put("steps", sum(steps))
            .put("activeKcal", sum(activeKcal))
            .put("totalKcal", sum(totalKcal))
            .put("activeMinutes", sum(activeTime))
            .put("distanceM", sum(distance))
    }

    /** The sum of aggregated values, whatever their type; durations in minutes, missing ones 0. */
    private fun sum(values: List<Any?>): Double = values.sumOf { value ->
        when (value) {
            is Number -> value.toDouble()
            is Duration -> value.toMillis() / 60_000.0
            else -> 0.0
        }
    }

    /** Runs a call's work as a coroutine; resolves with its result or rejects with its error. */
    private fun perform(call: PluginCall, work: suspend () -> JSObject) {
        scope.launch {
            try {
                call.resolve(work())
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                call.reject(error.message ?: error.toString(), error)
            }
        }
    }
}
