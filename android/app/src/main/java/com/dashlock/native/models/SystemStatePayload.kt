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

data class OrientationStatePayload(
    val orientation: String, // "landscape" | "portrait"
    val rotationDegrees: Int,
    val isFlat: Boolean
) {
    fun toWritableMap(): WritableMap = Arguments.createMap().apply {
        putString("orientation", orientation)
        putInt("rotationDegrees", rotationDegrees)
        putBoolean("isFlat", isFlat)
    }
}
