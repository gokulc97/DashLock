package com.dashlock.native

import android.content.Context
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class StandByNativeConfig(
    val enabled: Boolean,
    val activationMode: String,
    val requireLockScreen: Boolean,
    val stabilityDurationMs: Long,
    val backgroundMonitoringEnabled: Boolean,
    val exitOnPickup: Boolean,
    val reactivationDelayMs: Long,
    val movementSensitivity: String, // "low" | "medium" | "high"
    val orientationToleranceDeg: Int
)

/**
 * Persists StandBy configuration in SharedPreferences so native background monitoring
 * works independently of React Native JS, and maintains a bounded diagnostic log.
 */
class StandByStateRepository private constructor(context: Context) {

    private val prefs = context.getSharedPreferences("dashlock_native_prefs", Context.MODE_PRIVATE)
    private val logs = ArrayDeque<String>(MAX_LOGS)
    private val timeFmt = SimpleDateFormat("HH:mm:ss", Locale.US)

    fun loadConfig(): StandByNativeConfig {
        return StandByNativeConfig(
            enabled = prefs.getBoolean("enabled", true),
            activationMode = prefs.getString("activationMode", "charging_and_landscape") ?: "charging_and_landscape",
            requireLockScreen = prefs.getBoolean("requireLockScreen", true),
            stabilityDurationMs = prefs.getLong("stabilityDurationMs", 2000L),
            backgroundMonitoringEnabled = prefs.getBoolean("backgroundMonitoringEnabled", true),
            exitOnPickup = prefs.getBoolean("exitOnPickup", true),
            reactivationDelayMs = prefs.getLong("reactivationDelayMs", 2500L),
            movementSensitivity = prefs.getString("movementSensitivity", "medium") ?: "medium",
            orientationToleranceDeg = prefs.getInt("orientationToleranceDeg", 30)
        )
    }

    fun saveConfig(cfg: StandByNativeConfig) {
        prefs.edit()
            .putBoolean("enabled", cfg.enabled)
            .putString("activationMode", cfg.activationMode)
            .putBoolean("requireLockScreen", cfg.requireLockScreen)
            .putLong("stabilityDurationMs", cfg.stabilityDurationMs.coerceIn(500L, 10_000L))
            .putBoolean("backgroundMonitoringEnabled", cfg.backgroundMonitoringEnabled)
            .putBoolean("exitOnPickup", cfg.exitOnPickup)
            .putLong("reactivationDelayMs", cfg.reactivationDelayMs.coerceIn(500L, 15_000L))
            .putString("movementSensitivity", cfg.movementSensitivity)
            .putInt("orientationToleranceDeg", cfg.orientationToleranceDeg.coerceIn(15, 42))
            .apply()
    }

    @Synchronized
    fun appendLog(message: String) {
        val entry = "[${timeFmt.format(Date())}] $message"
        if (logs.size >= MAX_LOGS) {
            logs.removeFirst()
        }
        logs.addLast(entry)
    }

    @Synchronized
    fun getRecentLogs(): List<String> = logs.toList()

    companion object {
        private const val MAX_LOGS = 40

        @Volatile
        private var INSTANCE: StandByStateRepository? = null

        fun getInstance(context: Context): StandByStateRepository {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: StandByStateRepository(context.applicationContext).also { INSTANCE = it }
            }
        }
    }
}
