package com.dashlock.native.models

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap

data class PlacementStatePayload(
    val classification: String, // PORTRAIT | LANDSCAPE_LEFT | LANDSCAPE_RIGHT | MOVING | STABLE_PLACED | FACE_UP | FACE_DOWN | UNKNOWN
    val orientation: String, // "landscape" | "portrait"
    val isLandscape: Boolean,
    val isStablePlaced: Boolean,
    val isMoving: Boolean,
    val confidence: Float, // 0.0 .. 1.0
    val rotationDegrees: Int,
    val angularVelocityRms: Float,
    val linearAccelVariance: Float,
    val timestampMs: Long
) {
    fun toWritableMap(): WritableMap = Arguments.createMap().apply {
        putString("classification", classification)
        putString("orientation", orientation)
        putBoolean("isLandscape", isLandscape)
        putBoolean("isStablePlaced", isStablePlaced)
        putBoolean("isMoving", isMoving)
        putDouble("confidence", confidence.toDouble())
        putInt("rotationDegrees", rotationDegrees)
        putDouble("angularVelocityRms", angularVelocityRms.toDouble())
        putDouble("linearAccelVariance", linearAccelVariance.toDouble())
        putDouble("timestampMs", timestampMs.toDouble())
    }
}

data class ScreenLockPayload(
    val isScreenOn: Boolean,
    val isKeyguardLocked: Boolean,
    val isDeviceSecurelyLocked: Boolean,
    val lockStateLabel: String // "unlocked" | "lock_screen" | "screen_off_locked" | "screen_off_unlocked"
) {
    fun toWritableMap(): WritableMap = Arguments.createMap().apply {
        putBoolean("isScreenOn", isScreenOn)
        putBoolean("isKeyguardLocked", isKeyguardLocked)
        putBoolean("isDeviceSecurelyLocked", isDeviceSecurelyLocked)
        putString("lockStateLabel", lockStateLabel)
    }
}

data class StandByDiagnosticsPayload(
    val managerState: String,
    val rejectionReason: String,
    val isCharging: Boolean,
    val chargingType: String,
    val placement: PlacementStatePayload,
    val screenLock: ScreenLockPayload,
    val isBackgroundServiceRunning: Boolean,
    val recentLogs: List<String>
) {
    fun toWritableMap(): WritableMap = Arguments.createMap().apply {
        putString("managerState", managerState)
        putString("rejectionReason", rejectionReason)
        putBoolean("isCharging", isCharging)
        putString("chargingType", chargingType)
        putMap("placement", placement.toWritableMap())
        putMap("screenLock", screenLock.toWritableMap())
        putBoolean("isBackgroundServiceRunning", isBackgroundServiceRunning)
        val arr = Arguments.createArray()
        recentLogs.forEach { arr.pushString(it) }
        putArray("recentLogs", arr)
    }
}
