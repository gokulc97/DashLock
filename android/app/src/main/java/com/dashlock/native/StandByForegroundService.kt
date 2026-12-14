package com.dashlock.native

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import com.dashlock.MainActivity

/**
 * Dedicated Kotlin Foreground Service owning:
 * - ChargingReceiver
 * - PhysicalPlacementDetector (multi-sensor fusion with adaptive sampling)
 * - ScreenLockMonitor (ACTION_SCREEN_OFF / ON / USER_PRESENT + KeyguardManager)
 * - StandByActivationManager state machine
 * - MediaSessionTracker & AudioOutputMonitor
 *
 * Runs independently of whether the React Native UI is open or closed.
 */
class StandByForegroundService : Service() {

    private var chargingReceiver: ChargingReceiver? = null
    private var placementDetector: PhysicalPlacementDetector? = null
    private var screenLockMonitor: ScreenLockMonitor? = null

    override fun onCreate() {
        super.onCreate()
        isRunning = true
        startForeground(NOTIFICATION_ID, buildNotification())

        val manager = StandByActivationManager.getInstance(applicationContext)

        val receiver = ChargingReceiver()
        registerReceiver(receiver, ChargingReceiver.createIntentFilter())
        chargingReceiver = receiver

        val detector = PhysicalPlacementDetector(applicationContext) { placement ->
            manager.onPlacementUpdated(placement)
        }
        applySensitivity(detector, manager.config)
        placementDetector = detector

        manager.onSamplingModeRequested = { mode ->
            detector.setSamplingMode(mode)
        }

        val lockMonitor = ScreenLockMonitor(applicationContext) { lockState ->
            manager.onScreenLockUpdated(lockState)
        }
        lockMonitor.start()
        screenLockMonitor = lockMonitor

        // Trigger initial evaluation
        manager.onChargingUpdated(ChargingReceiver.readCurrentState(applicationContext))

        MediaSessionTracker.getInstance(applicationContext).startTracking()
        AudioOutputMonitor.getInstance(applicationContext).start()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val manager = StandByActivationManager.getInstance(applicationContext)
        placementDetector?.let { applySensitivity(it, manager.config) }
        return START_STICKY
    }

    override fun onDestroy() {
        isRunning = false
        chargingReceiver?.let {
            try {
                unregisterReceiver(it)
            } catch (_: Exception) {
            }
        }
        chargingReceiver = null
        placementDetector?.setSamplingMode(PhysicalPlacementDetector.SamplingMode.IDLE)
        placementDetector = null
        screenLockMonitor?.stop()
        screenLockMonitor = null
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun applySensitivity(detector: PhysicalPlacementDetector, cfg: StandByNativeConfig) {
        detector.stabilityDurationMs = cfg.stabilityDurationMs
        detector.orientationToleranceDeg = cfg.orientationToleranceDeg
        when (cfg.movementSensitivity) {
            "low" -> {
                detector.angularVelocityThreshold = 0.14f
                detector.accelVarianceThreshold = 0.12f
                detector.pickupAccelThreshold = 1.6f
                detector.pickupGyroThreshold = 0.7f
            }
            "high" -> {
                detector.angularVelocityThreshold = 0.04f
                detector.accelVarianceThreshold = 0.03f
                detector.pickupAccelThreshold = 0.75f
                detector.pickupGyroThreshold = 0.28f
            }
            else -> {
                detector.angularVelocityThreshold = 0.08f
                detector.accelVarianceThreshold = 0.06f
                detector.pickupAccelThreshold = 1.15f
                detector.pickupGyroThreshold = 0.45f
            }
        }
    }

    private fun buildNotification(): Notification {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "DashLock StandBy Background Monitor",
                NotificationManager.IMPORTANCE_LOW
            )
            nm.createNotificationChannel(channel)
        }

        val launchIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra("dashlock_standby_trigger", "notification_tap")
            putExtra("dashlock_standby_source", "Manual")
        }
        val pendingIntent = PendingIntent.getActivity(
            this,
            1002,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle("DashLock Intelligent StandBy")
            .setContentText("Monitoring charging, placement & lock state")
            .setOngoing(true)
            .setContentIntent(pendingIntent)
            .build()
    }

    companion object {
        private const val CHANNEL_ID = "dashlock_foreground"
        private const val NOTIFICATION_ID = 4101

        @Volatile
        var isRunning: Boolean = false
            private set
    }
}
