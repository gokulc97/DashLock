package com.dashlock.native

import android.content.ComponentName
import android.content.Intent
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.os.Handler
import android.os.Looper

/**
 * NotificationListenerService required by Android's MediaSessionManager.getActiveSessions().
 * Does not read or store private notification text; solely enables MediaController discovery
 * and triggers debounced session refreshes when media notifications change.
 */
class DashLockNotificationListenerService : NotificationListenerService() {

    private val mainHandler = Handler(Looper.getMainLooper())
    private var pendingRefresh: Runnable? = null

    override fun onListenerConnected() {
        super.onListenerConnected()
        instance = this
        MediaSessionTracker.getInstance(applicationContext).onListenerConnected()
    }

    override fun onListenerDisconnected() {
        super.onListenerDisconnected()
        if (instance === this) {
            instance = null
        }
        MediaSessionTracker.getInstance(applicationContext).onListenerDisconnected()
        requestRebind(ComponentName(this, DashLockNotificationListenerService::class.java))
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        scheduleDebouncedRefresh()
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification?) {
        scheduleDebouncedRefresh()
    }

    private fun scheduleDebouncedRefresh() {
        pendingRefresh?.let { mainHandler.removeCallbacks(it) }
        val task = Runnable {
            MediaSessionTracker.getInstance(applicationContext).refreshActiveSessions()
        }
        pendingRefresh = task
        mainHandler.postDelayed(task, 250L)
    }

    companion object {
        @Volatile
        var instance: DashLockNotificationListenerService? = null
            private set

        fun isConnected(): Boolean = instance != null
    }
}
