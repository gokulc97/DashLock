package com.dashlock.native

import android.app.KeyguardManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationCompat
import com.dashlock.MainActivity
import com.dashlock.native.models.ChargingStatePayload
import com.dashlock.native.models.OrientationStatePayload

/**
 * Coordinates StandBy activation rules while respecting Android 10+ Background Activity Launch (BAL)
 * restrictions and Samsung One UI lock-screen policies.
 *
 * Persists configuration in SharedPreferences so background monitoring works even when
 * the React Native JS process is not running.
 */
class StandByCoordinator private constructor(private val context: Context) {

    private val prefs = context.getSharedPreferences("dashlock_native_prefs", Context.MODE_PRIVATE)

    @Volatile var enabled: Boolean = prefs.getBoolean("enabled", true)
    @Volatile var activationMode: String = prefs.getString("activationMode", "charging_and_landscape") ?: "charging_and_landscape"
    @Volatile var requireLockScreen: Boolean = prefs.getBoolean("requireLockScreen", false)
    @Volatile var stabilityDurationMs: Long = prefs.getLong("stabilityDurationMs", 1500L)
    @Volatile var backgroundMonitoringEnabled: Boolean = prefs.getBoolean("backgroundMonitoringEnabled", true)

    @Volatile var isAppInForeground: Boolean = false
    @Volatile var isStandByVisible: Boolean = false
    @Volatile var dismissedForCurrentDock: Boolean = false

    private var lastCharging: ChargingStatePayload = ChargingReceiver.readCurrentState(context)
    private var lastOrientation: OrientationStatePayload = OrientationStatePayload("portrait", "portrait", 0, false, true)

    var onStandByTrigger: ((String) -> Unit)? = null

    fun saveConfig(
        enabled: Boolean,
        activationMode: String,
        requireLockScreen: Boolean,
        stabilityDurationMs: Long,
        backgroundMonitoringEnabled: Boolean
    ) {
        this.enabled = enabled
        this.activationMode = activationMode
        this.requireLockScreen = requireLockScreen
        this.stabilityDurationMs = stabilityDurationMs.coerceIn(0L, 10_000L)
        this.backgroundMonitoringEnabled = backgroundMonitoringEnabled

        prefs.edit()
            .putBoolean("enabled", enabled)
            .putString("activationMode", activationMode)
            .putBoolean("requireLockScreen", requireLockScreen)
            .putLong("stabilityDurationMs", this.stabilityDurationMs)
            .putBoolean("backgroundMonitoringEnabled", backgroundMonitoringEnabled)
            .apply()
    }

    fun onChargingStateUpdated(state: ChargingStatePayload) {
        val wasCharging = lastCharging.isCharging
        lastCharging = state
        if (wasCharging && !state.isCharging) {
            dismissedForCurrentDock = false
        }
        evaluateTrigger("charging_changed")
    }

    fun onOrientationUpdated(state: OrientationStatePayload) {
        val wasLandscape = lastOrientation.orientation == "landscape"
        lastOrientation = state
        if (wasLandscape && state.orientation != "landscape") {
            dismissedForCurrentDock = false
        }
        evaluateTrigger("orientation_changed")
    }

    fun markStandByExited() {
        isStandByVisible = false
        dismissedForCurrentDock = true
    }

    fun isDeviceLocked(): Boolean {
        val km = context.getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
        val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
        val keyguardLocked = km?.isKeyguardLocked ?: false
        val screenOff = pm?.isInteractive == false
        return keyguardLocked || screenOff
    }

    fun shouldActivateStandBy(): Boolean {
        if (!enabled || dismissedForCurrentDock) return false
        if (requireLockScreen && !isDeviceLocked()) return false

        return when (activationMode) {
            "charging_and_landscape" -> lastCharging.isCharging && lastOrientation.orientation == "landscape"
            "charging_only" -> lastCharging.isCharging
            "landscape_only" -> lastOrientation.orientation == "landscape"
            "manual" -> false
            else -> false
        }
    }

    fun evaluateTrigger(reason: String) {
        if (!shouldActivateStandBy() || isStandByVisible) return

        if (isAppInForeground) {
            onStandByTrigger?.invoke(reason)
            return
        }

        // Respect Android BAL restrictions:
        // 1. If user explicitly granted SYSTEM_ALERT_WINDOW, launch activity directly.
        // 2. If screen is locked / off and full-screen intent is allowed, post fullScreenIntent notification.
        // 3. Otherwise post a high-priority StandBy notification so user can tap to open.
        if (Settings.canDrawOverlays(context)) {
            launchStandByActivity(reason)
        } else {
            postStandByReadyNotification(reason, useFullScreen = isDeviceLocked())
        }
    }

    fun launchStandByActivity(reason: String) {
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
            putExtra("dashlock_standby_trigger", reason)
        }
        try {
            context.startActivity(intent)
        } catch (_: Exception) {
            postStandByReadyNotification(reason, useFullScreen = isDeviceLocked())
        }
    }

    private fun postStandByReadyNotification(reason: String, useFullScreen: Boolean) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        ensureChannel(nm)

        val openIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra("dashlock_standby_trigger", reason)
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            1001,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_idle_charging)
            .setContentTitle("Smart StandBy Ready")
            .setContentText("Charging in landscape · Tap to open StandBy")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)

        if (useFullScreen) {
            val canUseFsi = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                nm.canUseFullScreenIntent()
            } else {
                true
            }
            if (canUseFsi) {
                builder.setFullScreenIntent(pendingIntent, true)
            }
        }

        nm.notify(NOTIFICATION_ID, builder.build())
    }

    private fun ensureChannel(nm: NotificationManager) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "StandBy Activation",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Launches DashLock StandBy when charging horizontally"
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            }
            nm.createNotificationChannel(channel)
        }
    }

    companion object {
        private const val CHANNEL_ID = "dashlock_standby_trigger"
        private const val NOTIFICATION_ID = 4102

        @Volatile
        private var INSTANCE: StandByCoordinator? = null

        fun getInstance(context: Context): StandByCoordinator {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: StandByCoordinator(context.applicationContext).also { INSTANCE = it }
            }
        }
    }
}
