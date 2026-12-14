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
    val physicalState: String,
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
    val category: String,
    val deviceName: String,
    val isExternal: Boolean,
    val connectionType: String, // "Bluetooth" | "USB DAC" | "Wired" | "Built-in" | "External" | "Unavailable"
    val bluetoothCodec: String?, // e.g., "LDAC", "AAC", "SBC", "aptX", "aptX HD", null
    val codecStateLabel: String, // "Negotiated" | "Unavailable" | "Native PCM"
    val sampleRateHz: Int?, // e.g., 48000, 96000
    val bitsPerSample: Int?, // e.g., 16, 24, 32
    val channelMode: String?, // "Stereo" | "Mono"
    val maxSupportedSampleRateHz: Int?,
    val isLossyBluetooth: Boolean,
    val transferBitrateNote: String // Truthful note: Android does not expose live byte throughput
) {
    fun toWritableMap(): WritableMap = Arguments.createMap().apply {
        putString("category", category)
        putString("deviceName", deviceName)
        putBoolean("isExternal", isExternal)
        putString("connectionType", connectionType)
        putString("bluetoothCodec", bluetoothCodec)
        putString("codecStateLabel", codecStateLabel)
        if (sampleRateHz != null) putInt("sampleRateHz", sampleRateHz) else putNull("sampleRateHz")
        if (bitsPerSample != null) putInt("bitsPerSample", bitsPerSample) else putNull("bitsPerSample")
        putString("channelMode", channelMode)
        if (maxSupportedSampleRateHz != null) putInt("maxSupportedSampleRateHz", maxSupportedSampleRateHz) else putNull("maxSupportedSampleRateHz")
        putBoolean("isLossyBluetooth", isLossyBluetooth)
        putString("transferBitrateNote", transferBitrateNote)
    }
}
