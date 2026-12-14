package com.dashlock.native.models

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap

data class ChargingStatePayload(
    val isCharging: Boolean,
    val batteryLevel: Int,
    val chargingType: String, // "ac" | "usb" | "wireless" | "none"
    val temperatureCelsius: Float,
    val isBatterySaverOn: Boolean
) {
    fun toWritableMap(): WritableMap = Arguments.createMap().apply {
        putBoolean("isCharging", isCharging)
        putInt("batteryLevel", batteryLevel)
        putString("chargingType", chargingType)
        putDouble("temperatureCelsius", temperatureCelsius.toDouble())
        putBoolean("isBatterySaverOn", isBatterySaverOn)
    }
}

/**
 * Physical orientation state derived from Accelerometer / Rotation Vector sensors,
 * independent of Android's Auto-Rotate setting.
 */
data class OrientationStatePayload(
    val orientation: String, // "landscape" | "portrait"
    val physicalState: String, // "portrait" | "landscape_left" | "landscape_right" | "face_up" | "face_down" | "unknown"
    val rotationDegrees: Int,
    val isFlat: Boolean,
    val isStable: Boolean
) {
    fun toWritableMap(): WritableMap = Arguments.createMap().apply {
        putString("orientation", orientation)
        putString("physicalState", physicalState)
        putInt("rotationDegrees", rotationDegrees)
        putBoolean("isFlat", isFlat)
        putBoolean("isStable", isStable)
    }
}

data class AudioOutputPayload(
    val category: String, // "phone_speaker" | "wired_headphones" | "bluetooth_headphones" | "bluetooth_speaker" | "usb_dac" | "external" | "unavailable"
    val deviceName: String,
    val isExternal: Boolean
) {
    fun toWritableMap(): WritableMap = Arguments.createMap().apply {
        putString("category", category)
        putString("deviceName", deviceName)
        putBoolean("isExternal", isExternal)
    }
}
