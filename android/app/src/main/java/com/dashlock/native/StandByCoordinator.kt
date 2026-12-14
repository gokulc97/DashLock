package com.dashlock.native

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationCompat
import com.dashlock.MainActivity
import com.dashlock.native.models.ChargingStatePayload
import com.dashlock.native.models.OrientationStatePayload

/**
 * Coordinates StandBy activation rules while respecting Android 10+ Background Activity Launch (BAL)
 * restrictions. Never attempts to bypass OS security boundaries.
 *
 * Activation modes:
 * - "charging_and_landscape"
 * - "charging_only"
 * - "landscape_only"
 * - "manual"
 */
class StandByCoordinator private constructor(private val context: Context) {

    @Volatile var enabled: Boolean = true
    @Volatile var activationMode: String = "charging_and_landscape"
    @Volatile var isAppInForeground: Boolean = false

    private var lastCharging: ChargingStatePayload = ChargingReceiver.readCurrentState(context)
    private var lastOrientation: OrientationStatePayload = OrientationStatePayload("portrait", 0, false)

    var onStandByTrigger: ((String) -> Unit)? = null

    fun onChargingStateUpdated(state: ChargingStatePayload) {
        lastCharging = state
        evaluateTrigger("charging_changed")
    }

    fun onOrientationUpdated(state: OrientationStatePayload) {
        lastOrientation = state
        evaluateTrigger("orientation_changed")
    }

    fun shouldActivateStandBy(): Boolean {
        if (!enabled) return false
        return when (activationMode) {
            "charging_and_landscape" -> lastCharging.isCharging && lastOrientation.orientation == "landscape"
            "charging_only" -> lastCharging.isCharging
            "landscape_only" -> lastOrientation.orientation == "landscape"
            "manual" -> false
            else -> false
        }
    }

    fun evaluateTrigger(reason: String) {
        if (!shouldActivateStandBy()) return

        if (isAppInForeground) {
            onStandByTrigger?.invoke(reason)
            return
        }

        // Respect Android BAL restrictions:
        // 1. If user explicitly granted SYSTEM_ALERT_WINDOW, launch activity cleanly.
        // 2. Otherwise post a high-priority StandBy notification so user can tap to open.
        if (Settings.canDrawOverlays(context)) {
            launchStandByActivity(reason)
        } else {
            postStandByReadyNotification(reason)
        }
    }

    fun launchStandByActivity(reason: String) {
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra("dashlock_standby_trigger", reason)
        }
        try {
            context.startActivity(intent)
        } catch (_: Exception) {
            postStandByReadyNotification(reason)
        }
    }

    private fun postStandByReadyNotification(reason: String) {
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

        val notification: Notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_idle_charging)
            .setContentTitle("Smart StandBy Ready")
            .setContentText("Tap to open your music & lyrics StandBy dashboard")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_RECOMMENDATION)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .build()

        nm.notify(NOTIFICATION_ID, notification)
    }

    private fun ensureChannel(nm: NotificationManager) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "StandBy Activation",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Quickly launch DashLock StandBy when charging in landscape"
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
