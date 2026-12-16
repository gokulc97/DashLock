package com.dashlock.native

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.view.WindowManager
import androidx.core.content.ContextCompat
import com.dashlock.MainActivity
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.util.concurrent.Executors

class DashLockNativeModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext), LifecycleEventListener, ActivityEventListener {

    private var chargingReceiver: ChargingReceiver? = null
    private val mediaTracker = MediaSessionTracker.getInstance(reactContext)
    private val audioMonitor = AudioOutputMonitor.getInstance(reactContext)
    private val activationManager = StandByActivationManager.getInstance(reactContext)
    private val lyricsStorage = LyricsFileStorageManager(reactContext)
    private val localAudio = LocalAudioEngine(reactContext)
    private val ioExecutor = Executors.newSingleThreadExecutor()

    private var pendingSafExportPromise: Promise? = null
    private var pendingSafExportContent: String? = null
    private var pendingSafImportPromise: Promise? = null
    private var pendingSafAudioPromise: Promise? = null

    override fun getName(): String = "DashLockNative"

    init {
        reactContext.addLifecycleEventListener(this)
        reactContext.addActivityEventListener(this)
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

            audioMonitor.onAudioOutputChanged = { payload ->
                emitEvent("AudioOutputChanged", payload.toWritableMap())
            }
            audioMonitor.start()

            if (chargingReceiver == null) {
                val receiver = ChargingReceiver { state ->
                    emitEvent("ChargingStateChanged", state.toWritableMap())
                }
                reactContext.registerReceiver(receiver, ChargingReceiver.createIntentFilter())
                chargingReceiver = receiver
            }

            activationManager.onStandByTrigger = { reason, source ->
                val map = Arguments.createMap().apply {
                    putString("reason", reason)
                    putString("source", source)
                }
                emitEvent("StandByTriggered", map)
            }

            activationManager.onStandBySuspended = { reason ->
                val map = Arguments.createMap().apply { putString("reason", reason) }
                emitEvent("StandBySuspended", map)
            }

            activationManager.onStateChanged = { diag ->
                emitEvent("StandByStateChanged", diag.toWritableMap())
            }

            if (activationManager.config.backgroundMonitoringEnabled && !StandByForegroundService.isRunning) {
                try {
                    ContextCompat.startForegroundService(
                        reactContext,
                        Intent(reactContext, StandByForegroundService::class.java)
                    )
                } catch (_: Exception) {
                }
            }

            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("START_MONITORING_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun stopMonitoring(promise: Promise) {
        try {
            chargingReceiver?.let {
                try { reactContext.unregisterReceiver(it) } catch (_: Exception) {}
            }
            chargingReceiver = null
            if (!StandByForegroundService.isRunning) {
                mediaTracker.stopTracking()
                audioMonitor.stop()
            }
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
    fun getAudioOutput(promise: Promise) {
        val route = audioMonitor.getCurrentRoute()
        promise.resolve(route.toWritableMap())
    }

    @ReactMethod
    fun getStandByDiagnostics(promise: Promise) {
        promise.resolve(activationManager.getDiagnostics().toWritableMap())
    }

    @ReactMethod
    fun getPendingStandByTrigger(promise: Promise) {
        val reason = MainActivity.pendingTriggerReason
        val source = MainActivity.pendingTriggerSource ?: "Automatic"
        MainActivity.pendingTriggerReason = null
        MainActivity.pendingTriggerSource = null
        if (reason == null) {
            promise.resolve(null)
            return
        }
        val map = Arguments.createMap().apply {
            putString("reason", reason)
            putString("source", source)
        }
        promise.resolve(map)
    }

    @ReactMethod
    fun dispatchMediaAction(action: String, seekPositionMs: Double, promise: Promise) {
        val ok = mediaTracker.dispatchTransportAction(action, seekPositionMs.toLong())
        promise.resolve(ok)
    }

    @ReactMethod
    fun getSystemStatus(promise: Promise) {
        val charging = ChargingReceiver.readCurrentState(reactContext)
        val diag = activationManager.getDiagnostics()
        val audio = audioMonitor.getCurrentRoute()
        val cm = reactContext.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
        val caps = cm?.getNetworkCapabilities(cm.activeNetwork)
        val isWifi = caps?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true
        val isConnected = caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true

        val map = Arguments.createMap().apply {
            putMap("charging", charging.toWritableMap())
            putMap("placement", diag.placement.toWritableMap())
            putMap("audioOutput", audio.toWritableMap())
            putBoolean("isWifiConnected", isWifi)
            putBoolean("isNetworkConnected", isConnected)
            putBoolean("isBackgroundServiceRunning", StandByForegroundService.isRunning)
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

        val hasBluetoothConnect = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            ContextCompat.checkSelfPermission(
                reactContext, Manifest.permission.BLUETOOTH_CONNECT
            ) == PackageManager.PERMISSION_GRANTED
        } else true

        val pm = reactContext.getSystemService(Context.POWER_SERVICE) as? PowerManager
        val ignoringBatteryOpt = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            pm?.isIgnoringBatteryOptimizations(reactContext.packageName) ?: false
        } else true

        val canDrawOverlays = Settings.canDrawOverlays(reactContext)

        val nm = reactContext.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
        val canUseFullScreenIntent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            nm?.canUseFullScreenIntent() ?: false
        } else true

        val map = Arguments.createMap().apply {
            putBoolean("notificationListener", hasNotificationAccess)
            putBoolean("listenerConnected", DashLockNotificationListenerService.isConnected())
            putBoolean("location", hasLocation)
            putBoolean("postNotifications", hasPostNotifications)
            putBoolean("bluetoothConnect", hasBluetoothConnect)
            putBoolean("batteryOptimizationExempt", ignoringBatteryOpt)
            putBoolean("overlayPermission", canDrawOverlays)
            putBoolean("fullScreenIntent", canUseFullScreenIntent)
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
    fun setStandByConfig(
        enabled: Boolean,
        activationMode: String,
        requireLockScreen: Boolean,
        stabilityDurationMs: Double,
        backgroundMonitoringEnabled: Boolean,
        exitOnPickup: Boolean,
        reactivationDelayMs: Double,
        movementSensitivity: String,
        orientationToleranceDeg: Int,
        promise: Promise
    ) {
        activationManager.reloadConfig(
            StandByNativeConfig(
                enabled = enabled,
                activationMode = activationMode,
                requireLockScreen = requireLockScreen,
                stabilityDurationMs = stabilityDurationMs.toLong(),
                backgroundMonitoringEnabled = backgroundMonitoringEnabled,
                exitOnPickup = exitOnPickup,
                reactivationDelayMs = reactivationDelayMs.toLong(),
                movementSensitivity = movementSensitivity,
                orientationToleranceDeg = orientationToleranceDeg
            )
        )
        if (backgroundMonitoringEnabled) {
            try {
                ContextCompat.startForegroundService(
                    reactContext,
                    Intent(reactContext, StandByForegroundService::class.java)
                )
            } catch (_: Exception) {
            }
        }
        promise.resolve(true)
    }

    @ReactMethod
    fun setStandByVisible(visible: Boolean, promise: Promise) {
        activationManager.markStandByVisible(visible)
        promise.resolve(true)
    }

    @ReactMethod
    fun markStandByExited(promise: Promise) {
        activationManager.markStandByExitedByUser()
        promise.resolve(true)
    }

    @ReactMethod
    fun setForceLandscape(force: Boolean, promise: Promise) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.resolve(false)
            return
        }
        activity.runOnUiThread {
            activity.requestedOrientation = if (force) {
                ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            } else {
                ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
            }
            promise.resolve(true)
        }
    }

    @ReactMethod
    fun setKeepScreenAwake(keepAwake: Boolean, promise: Promise) {
        val activity = reactContext.currentActivity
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

    @ReactMethod
    fun saveLyricsJson(
        category: String,
        artist: String,
        songTitle: String,
        customFilename: String?,
        jsonContent: String,
        promise: Promise
    ) {
        ioExecutor.execute {
            try {
                promise.resolve(lyricsStorage.saveLyricsJson(category, artist, songTitle, customFilename, jsonContent))
            } catch (e: Exception) {
                promise.reject("SAVE_LYRICS_ERROR", e.message, e)
            }
        }
    }

    @ReactMethod
    fun checkLyricsFileExists(
        category: String,
        artist: String,
        songTitle: String,
        customFilename: String?,
        promise: Promise
    ) {
        ioExecutor.execute {
            promise.resolve(lyricsStorage.checkFileExists(category, artist, songTitle, customFilename))
        }
    }

    @ReactMethod
    fun listLocalLyrics(promise: Promise) {
        ioExecutor.execute {
            try {
                promise.resolve(lyricsStorage.listAllLyricsFiles())
            } catch (e: Exception) {
                promise.reject("LIST_LYRICS_ERROR", e.message, e)
            }
        }
    }

    @ReactMethod
    fun readLyricsJson(filePath: String, promise: Promise) {
        ioExecutor.execute {
            promise.resolve(lyricsStorage.readLyricsJson(filePath))
        }
    }

    @ReactMethod
    fun deleteLyricsJson(filePath: String, promise: Promise) {
        ioExecutor.execute {
            promise.resolve(lyricsStorage.deleteLyricsJson(filePath))
        }
    }

    @ReactMethod
    fun renameLyricsJson(filePath: String, newFilename: String, promise: Promise) {
        ioExecutor.execute {
            promise.resolve(lyricsStorage.renameLyricsJson(filePath, newFilename))
        }
    }

    @ReactMethod
    fun exportLyricsWithSaf(suggestedFilename: String, jsonContent: String, promise: Promise) {
        launchSafExport(suggestedFilename, jsonContent, "application/json", promise)
    }

    @ReactMethod
    fun exportFileWithSaf(
        suggestedFilename: String,
        content: String,
        mimeType: String,
        promise: Promise
    ) {
        launchSafExport(
            suggestedFilename,
            content,
            mimeType.ifBlank { "application/octet-stream" },
            promise
        )
    }

    private fun launchSafExport(
        suggestedFilename: String,
        content: String,
        mimeType: String,
        promise: Promise
    ) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "No active Activity for SAF export")
            return
        }
        pendingSafExportPromise = promise
        pendingSafExportContent = content
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = mimeType
            putExtra(Intent.EXTRA_TITLE, suggestedFilename)
        }
        activity.startActivityForResult(intent, REQ_SAF_EXPORT)
    }

    @ReactMethod
    fun importLyricsWithSaf(promise: Promise) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "No active Activity for SAF import")
            return
        }
        pendingSafImportPromise = promise
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/json", "text/plain"))
        }
        activity.startActivityForResult(intent, REQ_SAF_IMPORT)
    }

    @ReactMethod
    fun pickLocalAudioWithSaf(promise: Promise) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "No active Activity for audio picker")
            return
        }
        pendingSafAudioPromise = promise
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "audio/*"
        }
        activity.startActivityForResult(intent, REQ_SAF_AUDIO)
    }

    @ReactMethod
    fun localAudioControl(action: String, value: Double, promise: Promise) {
        try {
            promise.resolve(localAudio.control(action, value))
        } catch (e: Exception) {
            promise.reject("LOCAL_AUDIO_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getLocalAudioState(promise: Promise) {
        promise.resolve(localAudio.getState())
    }

    override fun onActivityResult(activity: Activity?, requestCode: Int, resultCode: Int, data: Intent?) {
        val uri: Uri? = data?.data
        when (requestCode) {
            REQ_SAF_EXPORT -> {
                val p = pendingSafExportPromise
                val content = pendingSafExportContent
                pendingSafExportPromise = null
                pendingSafExportContent = null
                if (resultCode == Activity.RESULT_OK && uri != null && content != null) {
                    ioExecutor.execute {
                        try {
                            reactContext.contentResolver.openOutputStream(uri)?.use { out ->
                                out.write(content.toByteArray(Charsets.UTF_8))
                            }
                            p?.resolve(uri.toString())
                        } catch (e: Exception) {
                            p?.reject("SAF_EXPORT_WRITE_ERROR", e.message, e)
                        }
                    }
                } else {
                    p?.resolve(null)
                }
            }
            REQ_SAF_IMPORT -> {
                val p = pendingSafImportPromise
                pendingSafImportPromise = null
                if (resultCode == Activity.RESULT_OK && uri != null) {
                    ioExecutor.execute {
                        try {
                            val text = reactContext.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
                            p?.resolve(text)
                        } catch (e: Exception) {
                            p?.reject("SAF_IMPORT_READ_ERROR", e.message, e)
                        }
                    }
                } else {
                    p?.resolve(null)
                }
            }
            REQ_SAF_AUDIO -> {
                val p = pendingSafAudioPromise
                pendingSafAudioPromise = null
                if (resultCode == Activity.RESULT_OK && uri != null) {
                    try {
                        reactContext.contentResolver.takePersistableUriPermission(
                            uri,
                            Intent.FLAG_GRANT_READ_URI_PERMISSION
                        )
                    } catch (_: Exception) {
                    }
                    ioExecutor.execute {
                        try {
                            p?.resolve(localAudio.loadAudio(uri.toString()))
                        } catch (e: Exception) {
                            p?.reject("AUDIO_LOAD_ERROR", e.message, e)
                        }
                    }
                } else {
                    p?.resolve(null)
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent?) {
        // Handled in MainActivity
    }

    override fun onHostResume() {
        activationManager.isAppInForeground = true
        mediaTracker.refreshActiveSessions()
    }

    override fun onHostPause() {
        activationManager.isAppInForeground = false
    }

    override fun onHostDestroy() {
        activationManager.isAppInForeground = false
    }

    private fun emitEvent(eventName: String, params: WritableMap?) {
        if (!reactContext.hasActiveReactInstance()) return
        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, params)
    }

    companion object {
        private const val REQ_SAF_EXPORT = 7101
        private const val REQ_SAF_IMPORT = 7102
        private const val REQ_SAF_AUDIO = 7103
    }
}
