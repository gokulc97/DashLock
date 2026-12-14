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
 * Dedicated Kotlin Foreground Service that keeps charging detection, physical orientation
 * sensor monitoring, MediaSession tracking, and audio output routing alive independently
 * of whether the React Native UI is open or closed.
 */
class StandByForegroundService : Service() {

    private var chargingReceiver: ChargingReceiver? = null
    private var orientationMonitor: OrientationMonitor? = null

    override fun onCreate() {
        super.onCreate()
        isRunning = true
        startForeground(NOTIFICATION_ID, buildNotification())

        val receiver = ChargingReceiver()
        registerReceiver(receiver, ChargingReceiver.createIntentFilter())
        chargingReceiver = receiver

        val coordinator = StandByCoordinator.getInstance(applicationContext)
        val monitor = OrientationMonitor(applicationContext) { }
        monitor.stabilityDurationMs = coordinator.stabilityDurationMs
        monitor.start()
        orientationMonitor = monitor

        MediaSessionTracker.getInstance(applicationContext).startTracking()
        AudioOutputMonitor.getInstance(applicationContext).start()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val coordinator = StandByCoordinator.getInstance(applicationContext)
        orientationMonitor?.stabilityDurationMs = coordinator.stabilityDurationMs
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
        orientationMonitor?.stop()
        orientationMonitor = null
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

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
        }
        val pendingIntent = PendingIntent.getActivity(
            this,
            1002,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle("DashLock StandBy Monitoring")
            .setContentText("Ready for horizontal charging & music lyrics")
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
