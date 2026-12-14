package com.dashlock.native

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.SystemClock
import android.provider.Settings
import androidx.core.app.NotificationCompat
import com.dashlock.MainActivity
import com.dashlock.native.models.ChargingStatePayload
import com.dashlock.native.models.PlacementStatePayload
import com.dashlock.native.models.ScreenLockPayload
import com.dashlock.native.models.StandByDiagnosticsPayload

/**
 * Dedicated iPhone-style StandBy Activation State Machine.
 *
 * States:
 * DISABLED | MONITORING | CHARGING_DETECTED | LANDSCAPE_DETECTED | DEVICE_MOVING |
 * STABILITY_CHECK | LOCKED_CONFIRMED | STANDBY_ACTIVE | STANDBY_SUSPENDED | ERROR
 *
 * All activation & pickup-suspend decisions are made natively in Kotlin.
 */
class StandByActivationManager private constructor(private val context: Context) {

    enum class State {
        DISABLED,
        MONITORING,
        CHARGING_DETECTED,
        LANDSCAPE_DETECTED,
        DEVICE_MOVING,
        STABILITY_CHECK,
        LOCKED_CONFIRMED,
        STANDBY_ACTIVE,
        STANDBY_SUSPENDED,
        ERROR
    }

    private val repo = StandByStateRepository.getInstance(context)
    @Volatile var config: StandByNativeConfig = repo.loadConfig()
        private set

    @Volatile var currentState: State = if (config.enabled) State.MONITORING else State.DISABLED
        private set
    @Volatile var lastRejectionReason: String = "Waiting for conditions"
        private set

    @Volatile var isAppInForeground: Boolean = false
    @Volatile var isStandByVisible: Boolean = false
    @Volatile var lastActivationSource: String = "Automatic"
    private var dismissedForCurrentDock: Boolean = false
    private var lastSuspendedElapsedMs: Long = 0L
    private var lastLaunchElapsedMs: Long = 0L

    private val lockReader = ScreenLockMonitor(context) { }
    private var lastCharging: ChargingStatePayload = ChargingReceiver.readCurrentState(context)
    private var lastPlacement: PlacementStatePayload = PlacementStatePayload(
        classification = "UNKNOWN",
        orientation = "portrait",
        isLandscape = false,
        isStablePlaced = false,
        isMoving = false,
        confidence = 0f,
        rotationDegrees = 0,
        angularVelocityRms = 0f,
        linearAccelVariance = 0f,
        timestampMs = 0L
    )
    private var lastScreenLock: ScreenLockPayload = lockReader.readCurrentLockState()

    var onStandByTrigger: ((String, String) -> Unit)? = null
    var onStandBySuspended: ((String) -> Unit)? = null
    var onStateChanged: ((StandByDiagnosticsPayload) -> Unit)? = null
    var onSamplingModeRequested: ((PhysicalPlacementDetector.SamplingMode) -> Unit)? = null

    fun reloadConfig(newConfig: StandByNativeConfig) {
        config = newConfig
        repo.saveConfig(newConfig)
        repo.appendLog("Config updated: mode=${newConfig.activationMode}, lockReq=${newConfig.requireLockScreen}, stab=${newConfig.stabilityDurationMs}ms")
        evaluateStateMachine("config_updated")
    }

    fun onChargingUpdated(state: ChargingStatePayload) {
        val wasCharging = lastCharging.isCharging
        lastCharging = state
        if (wasCharging && !state.isCharging) {
            dismissedForCurrentDock = false
            repo.appendLog("Charger disconnected")
        } else if (!wasCharging && state.isCharging) {
            repo.appendLog("Charger connected (${state.chargingType})")
        }
        evaluateStateMachine("charging_changed")
    }

    fun onPlacementUpdated(placement: PlacementStatePayload) {
        lastPlacement = placement
        evaluateStateMachine("placement_updated")
    }

    fun onScreenLockUpdated(lockState: ScreenLockPayload) {
        val prevLabel = lastScreenLock.lockStateLabel
        lastScreenLock = lockState
        if (prevLabel != lockState.lockStateLabel) {
            repo.appendLog("Screen/Lock: ${lockState.lockStateLabel}")
        }
        evaluateStateMachine("screen_lock_changed")
    }

    fun markStandByVisible(visible: Boolean) {
        isStandByVisible = visible
        if (visible) {
            transitionTo(State.STANDBY_ACTIVE, "Active")
        }
    }

    fun markStandByExitedByUser() {
        isStandByVisible = false
        dismissedForCurrentDock = true
        transitionTo(State.MONITORING, "Exited by user (monitoring continues)")
    }

    fun getDiagnostics(): StandByDiagnosticsPayload {
        return StandByDiagnosticsPayload(
            managerState = currentState.name,
            rejectionReason = lastRejectionReason,
            isCharging = lastCharging.isCharging,
            chargingType = lastCharging.chargingType,
            placement = lastPlacement,
            screenLock = lastScreenLock,
            isBackgroundServiceRunning = StandByForegroundService.isRunning,
            recentLogs = repo.getRecentLogs()
        )
    }

    private fun updateAdaptiveSampling() {
        // Keep placement detector active whenever StandBy is enabled (and not manual-only)
        // so "Place in landscape -> Lock -> Connect charger" works regardless of event order.
        val mode = when {
            !config.enabled || config.activationMode == "manual" -> PhysicalPlacementDetector.SamplingMode.IDLE
            currentState == State.STABILITY_CHECK || currentState == State.LANDSCAPE_DETECTED || currentState == State.CHARGING_DETECTED ->
                PhysicalPlacementDetector.SamplingMode.VERIFYING
            else -> PhysicalPlacementDetector.SamplingMode.MONITORING
        }
        onSamplingModeRequested?.invoke(mode)
    }

    @Synchronized
    private fun evaluateStateMachine(triggerReason: String) {
        // Reconcile fresh charging & lock states so event order never causes stale state
        lastCharging = ChargingReceiver.readCurrentState(context)
        lastScreenLock = lockReader.readCurrentLockState()
        updateAdaptiveSampling()

        if (!config.enabled) {
            transitionTo(State.DISABLED, "StandBy disabled in settings")
            return
        }

        // Pickup / motion suspend handling while StandBy is active
        if (isStandByVisible || currentState == State.STANDBY_ACTIVE) {
            if (config.exitOnPickup && (lastPlacement.isMoving || !lastPlacement.isLandscape)) {
                isStandByVisible = false
                lastSuspendedElapsedMs = SystemClock.elapsedRealtime()
                transitionTo(State.STANDBY_SUSPENDED, "Suspended: phone picked up or moved (${lastPlacement.classification})")
                onStandBySuspended?.invoke("pickup_detected")
                return
            }
            if (!lastCharging.isCharging && config.activationMode != "landscape_only") {
                isStandByVisible = false
                transitionTo(State.MONITORING, "Exited: charger disconnected")
                onStandBySuspended?.invoke("charger_disconnected")
                return
            }
            return
        }

        if (dismissedForCurrentDock) {
            transitionTo(State.MONITORING, "Dismissed for current dock session")
            return
        }

        if (config.activationMode == "manual") {
            transitionTo(State.MONITORING, "Manual activation mode selected")
            return
        }

        // 1. Check charging condition
        val chargingOk = when (config.activationMode) {
            "landscape_only" -> true
            else -> lastCharging.isCharging
        }
        if (!chargingOk) {
            transitionTo(State.MONITORING, "Waiting for charger")
            return
        }

        // 2. Check physical landscape & motion
        val landscapeRequired = config.activationMode != "charging_only"
        if (landscapeRequired) {
            if (lastPlacement.isMoving) {
                transitionTo(State.DEVICE_MOVING, "Device is moving (var=${"%.3f".format(lastPlacement.linearAccelVariance)}, gyro=${"%.3f".format(lastPlacement.angularVelocityRms)})")
                return
            }
            if (!lastPlacement.isLandscape) {
                transitionTo(State.CHARGING_DETECTED, "Charging, waiting for physical landscape (${lastPlacement.classification})")
                return
            }
            if (!lastPlacement.isStablePlaced) {
                transitionTo(State.STABILITY_CHECK, "Landscape detected, verifying surface stability (conf=${(lastPlacement.confidence * 100).toInt()}%)")
                return
            }
        }

        // 3. Check lock-screen condition
        if (config.requireLockScreen && !lastScreenLock.isKeyguardLocked) {
            transitionTo(State.LANDSCAPE_DETECTED, "Stable landscape + charging, waiting for device lock (${lastScreenLock.lockStateLabel})")
            return
        }

        // Reactivation cooldown after pickup suspension
        val now = SystemClock.elapsedRealtime()
        if (currentState == State.STANDBY_SUSPENDED && now - lastSuspendedElapsedMs < config.reactivationDelayMs) {
            transitionTo(State.STANDBY_SUSPENDED, "Waiting reactivation delay after pickup")
            return
        }

        // Prevent duplicate launches within 2.5 seconds
        if (now - lastLaunchElapsedMs < 2500L) {
            return
        }

        lastLaunchElapsedMs = now
        transitionTo(State.LOCKED_CONFIRMED, "All conditions confirmed ($triggerReason)")
        activateStandBy(triggerReason)
    }

    private fun activateStandBy(reason: String) {
        lastActivationSource = "Automatic"
        if (isAppInForeground) {
            isStandByVisible = true
            transitionTo(State.STANDBY_ACTIVE, "Activated in foreground ($reason)")
            onStandByTrigger?.invoke(reason, "Automatic")
            return
        }

        if (Settings.canDrawOverlays(context)) {
            launchStandByActivity(reason, "Automatic")
        } else {
            postStandByReadyNotification(reason, "Automatic", useFullScreen = lastScreenLock.isKeyguardLocked || !lastScreenLock.isScreenOn)
        }
    }

    fun launchStandByActivity(reason: String, source: String = "Automatic") {
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
            putExtra("dashlock_standby_trigger", reason)
            putExtra("dashlock_standby_source", source)
        }
        try {
            context.startActivity(intent)
            isStandByVisible = true
            transitionTo(State.STANDBY_ACTIVE, "Launched StandByActivity ($reason, $source)")
        } catch (e: Exception) {
            repo.appendLog("BAL blocked direct launch: ${e.message}")
            postStandByReadyNotification(reason, source, useFullScreen = true)
        }
    }

    private fun postStandByReadyNotification(reason: String, source: String, useFullScreen: Boolean) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        ensureChannel(nm)

        val openIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra("dashlock_standby_trigger", reason)
            putExtra("dashlock_standby_source", source)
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
            .setContentText("Charging in stable landscape · Tap to open StandBy")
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
                repo.appendLog("Posted fullScreenIntent notification")
            } else {
                repo.appendLog("FSI permission denied; posted standard StandBy notification")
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
                description = "Launches DashLock StandBy when charging on a stable surface"
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            }
            nm.createNotificationChannel(channel)
        }
    }

    private fun transitionTo(next: State, reason: String) {
        val changed = next != currentState || reason != lastRejectionReason
        if (next != currentState) {
            repo.appendLog("State: ${currentState.name} -> ${next.name} ($reason)")
        }
        currentState = next
        lastRejectionReason = reason
        if (changed) {
            onStateChanged?.invoke(getDiagnostics())
        }
    }

    companion object {
        private const val CHANNEL_ID = "dashlock_standby_trigger"
        private const val NOTIFICATION_ID = 4102

        @Volatile
        private var INSTANCE: StandByActivationManager? = null

        fun getInstance(context: Context): StandByActivationManager {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: StandByActivationManager(context.applicationContext).also { INSTANCE = it }
            }
        }
    }
}
