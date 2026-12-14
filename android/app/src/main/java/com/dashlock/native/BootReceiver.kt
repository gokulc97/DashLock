package com.dashlock.native

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

/**
 * Restarts StandByForegroundService on device boot or app update if the user
 * enabled background StandBy monitoring.
 */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (action == Intent.ACTION_BOOT_COMPLETED || action == Intent.ACTION_MY_PACKAGE_REPLACED) {
            val coordinator = StandByCoordinator.getInstance(context)
            if (coordinator.backgroundMonitoringEnabled && coordinator.enabled) {
                val serviceIntent = Intent(context, StandByForegroundService::class.java)
                try {
                    ContextCompat.startForegroundService(context, serviceIntent)
                } catch (_: Exception) {
                }
            }
        }
    }
}
