package com.dashlock.native

import android.Manifest
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.view.WindowManager
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule

class DashLockNativeModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext), LifecycleEventListener {

    private var chargingReceiver: ChargingReceiver? = null
    private var orientationMonitor: OrientationMonitor? = null
    private val mediaTracker = MediaSessionTracker.getInstance(reactContext)
    private val coordinator = StandByCoordinator.getInstance(reactContext)

    override fun getName(): String = "DashLockNative"

    init {
        reactContext.addLifecycleEventListener(this)
    }

    @ReactMethod
    fun addListener(eventName: String) {
        // Required for NativeEventEmitter
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // Required for NativeEventEmitter
    }

    @ReactMethod
    fun startMonitoring(promise: Promise) {
        try {
            mediaTracker.onSessionChanged = { payload ->
                emitEvent("MusicSessionChanged", payload?.toWritableMap())
            }
            mediaTracker.startTracking()

            if (chargingReceiver == null) {
                val receiver = ChargingReceiver { state ->
                    emitEvent("ChargingStateChanged", state.toWritableMap())
                }
                reactContext.registerReceiver(receiver, ChargingReceiver.createIntentFilter())
                chargingReceiver = receiver
            }

            if (orientationMonitor == null) {
                val monitor = OrientationMonitor(reactContext) { state ->
                    emitEvent("OrientationChanged", state.toWritableMap())
                }
                monitor.start()
                orientationMonitor = monitor
            }

            coordinator.onStandByTrigger = { reason ->
                val map = Arguments.createMap().apply { putString("reason", reason) }
                emitEvent("StandByTriggered", map)
            }

            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("START_MONITORING_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun stopMonitoring(promise: Promise) {
        try {
            mediaTracker.stopTracking()
            chargingReceiver?.let {
                try { reactContext.unregisterReceiver(it) } catch (_: Exception) {}
            }
            chargingReceiver = null
            orientationMonitor?.stop()
            orientationMonitor = null
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("STOP_MONITORING_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getCurrentMusicSession(promise: Promise) {
        mediaTracker.refreshActiveSessions()
        val payload = mediaTracker.getCurrentPayload()
        promise.resolve(payload?.toWritableMap())
    }

    @ReactMethod
    fun dispatchMediaAction(action: String, seekPositionMs: Double, promise: Promise) {
        val ok = mediaTracker.dispatchTransportAction(action, seekPositionMs.toLong())
        promise.resolve(ok)
    }

    @ReactMethod
    fun getSystemStatus(promise: Promise) {
        val charging = ChargingReceiver.readCurrentState(reactContext)
        val orientation = orientationMonitor?.getCurrentState()
        val cm = reactContext.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
        val caps = cm?.getNetworkCapabilities(cm.activeNetwork)
        val isWifi = caps?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true
        val isConnected = caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true

        val map = Arguments.createMap().apply {
            putMap("charging", charging.toWritableMap())
            orientation?.let { putMap("orientation", it.toWritableMap()) }
            putBoolean("isWifiConnected", isWifi)
            putBoolean("isNetworkConnected", isConnected)
        }
        promise.resolve(map)
    }

    @ReactMethod
    fun getPermissionStatus(promise: Promise) {
        val enabledListeners = Settings.Secure.getString(
            reactContext.contentResolver,
            "enabled_notification_listeners"
        ) ?: ""
        val listenerComponent = ComponentName(reactContext, DashLockNotificationListenerService::class.java)
        val hasNotificationAccess = enabledListeners.contains(listenerComponent.flattenToString())

        val hasLocation = ContextCompat.checkSelfPermission(
            reactContext, Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED

        val hasPostNotifications = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                reactContext, Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else true

        val pm = reactContext.getSystemService(Context.POWER_SERVICE) as? PowerManager
        val ignoringBatteryOpt = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            pm?.isIgnoringBatteryOptimizations(reactContext.packageName) ?: false
        } else true

        val canDrawOverlays = Settings.canDrawOverlays(reactContext)

        val map = Arguments.createMap().apply {
            putBoolean("notificationListener", hasNotificationAccess)
            putBoolean("listenerConnected", DashLockNotificationListenerService.isConnected())
            putBoolean("location", hasLocation)
            putBoolean("postNotifications", hasPostNotifications)
            putBoolean("batteryOptimizationExempt", ignoringBatteryOpt)
            putBoolean("overlayPermission", canDrawOverlays)
        }
        promise.resolve(map)
    }

    @ReactMethod
    fun openNotificationListenerSettings(promise: Promise) {
        val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        reactContext.startActivity(intent)
        promise.resolve(true)
    }

    @ReactMethod
    fun openBatteryOptimizationSettings(promise: Promise) {
        val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
            data = Uri.parse("package:${reactContext.packageName}")
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        reactContext.startActivity(intent)
        promise.resolve(true)
    }

    @ReactMethod
    fun openOverlaySettings(promise: Promise) {
        val intent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION).apply {
            data = Uri.parse("package:${reactContext.packageName}")
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        reactContext.startActivity(intent)
        promise.resolve(true)
    }

    @ReactMethod
    fun setStandByConfig(enabled: Boolean, activationMode: String, promise: Promise) {
        coordinator.enabled = enabled
        coordinator.activationMode = activationMode
        promise.resolve(true)
    }

    @ReactMethod
    fun setKeepScreenAwake(keepAwake: Boolean, promise: Promise) {
        val activity = currentActivity
        if (activity == null) {
            promise.resolve(false)
            return
        }
        activity.runOnUiThread {
            if (keepAwake) {
                activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            } else {
                activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            }
            promise.resolve(true)
        }
    }

    @ReactMethod
    fun setForegroundServiceEnabled(enabled: Boolean, promise: Promise) {
        val intent = Intent(reactContext, StandByForegroundService::class.java)
        if (enabled) {
            ContextCompat.startForegroundService(reactContext, intent)
        } else {
            reactContext.stopService(intent)
        }
        promise.resolve(true)
    }

    override fun onHostResume() {
        coordinator.isAppInForeground = true
        mediaTracker.refreshActiveSessions()
    }

    override fun onHostPause() {
        coordinator.isAppInForeground = false
    }

    override fun onHostDestroy() {
        coordinator.isAppInForeground = false
    }

    private fun emitEvent(eventName: String, params: WritableMap?) {
        if (!reactContext.hasActiveReactInstance()) return
        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, params)
    }
}
