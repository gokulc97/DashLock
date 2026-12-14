package com.dashlock.native

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import com.dashlock.native.models.AudioOutputPayload

/**
 * Detects the active Android audio output route using AudioManager and AudioDeviceCallback.
 * Distinguishes active music routing from merely paired devices.
 */
class AudioOutputMonitor private constructor(private val context: Context) {

    private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
    private val mainHandler = Handler(Looper.getMainLooper())
    private var isRegistered = false
    private var lastPayload: AudioOutputPayload? = null

    var onAudioOutputChanged: ((AudioOutputPayload) -> Unit)? = null

    private val deviceCallback = object : AudioDeviceCallback() {
        override fun onAudioDevicesAdded(addedDevices: Array<out AudioDeviceInfo>?) {
            emitCurrentRoute()
        }

        override fun onAudioDevicesRemoved(removedDevices: Array<out AudioDeviceInfo>?) {
            emitCurrentRoute()
        }
    }

    fun start() {
        if (!isRegistered) {
            audioManager?.registerAudioDeviceCallback(deviceCallback, mainHandler)
            isRegistered = true
        }
        emitCurrentRoute()
    }

    fun stop() {
        if (isRegistered) {
            try {
                audioManager?.unregisterAudioDeviceCallback(deviceCallback)
            } catch (_: Exception) {
            }
            isRegistered = false
        }
    }

    fun getCurrentRoute(): AudioOutputPayload {
        val am = audioManager ?: return AudioOutputPayload("unavailable", "Audio output unavailable", false)

        val candidateDevices: List<AudioDeviceInfo> = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val mediaAttrs = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build()
            am.getAudioDevicesForAttributes(mediaAttrs)
        } else {
            am.getDevices(AudioManager.GET_DEVICES_OUTPUTS).toList()
        }

        val resolved = resolveBestDevice(candidateDevices)
        lastPayload = resolved
        return resolved
    }

    private fun emitCurrentRoute() {
        val prev = lastPayload
        val current = getCurrentRoute()
        if (prev != current) {
            onAudioOutputChanged?.invoke(current)
        }
    }

    private fun resolveBestDevice(devices: List<AudioDeviceInfo>): AudioOutputPayload {
        if (devices.isEmpty()) {
            return AudioOutputPayload("unavailable", "Audio output unavailable", false)
        }

        // Priority: USB DAC > Bluetooth A2DP/BLE > Wired > HDMI/Line > Built-in Speaker
        val usb = devices.firstOrNull {
            it.type == AudioDeviceInfo.TYPE_USB_DEVICE ||
                it.type == AudioDeviceInfo.TYPE_USB_HEADSET ||
                it.type == AudioDeviceInfo.TYPE_USB_ACCESSORY
        }
        if (usb != null) {
            val name = extractProductName(usb, "USB Audio DAC")
            return AudioOutputPayload("usb_dac", name, true)
        }

        val bt = devices.firstOrNull {
            it.type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP ||
                (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
                    (it.type == AudioDeviceInfo.TYPE_BLE_HEADSET ||
                        it.type == AudioDeviceInfo.TYPE_BLE_SPEAKER ||
                        it.type == AudioDeviceInfo.TYPE_BLE_BROADCAST))
        }
        if (bt != null) {
            val name = extractProductName(bt, "Bluetooth Audio")
            val isSpeaker = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
                bt.type == AudioDeviceInfo.TYPE_BLE_SPEAKER
            return AudioOutputPayload(
                category = if (isSpeaker) "bluetooth_speaker" else "bluetooth_headphones",
                deviceName = name,
                isExternal = true
            )
        }

        val wired = devices.firstOrNull {
            it.type == AudioDeviceInfo.TYPE_WIRED_HEADPHONES ||
                it.type == AudioDeviceInfo.TYPE_WIRED_HEADSET
        }
        if (wired != null) {
            val name = extractProductName(wired, "Wired Headphones")
            return AudioOutputPayload("wired_headphones", name, true)
        }

        val external = devices.firstOrNull {
            it.type == AudioDeviceInfo.TYPE_HDMI ||
                it.type == AudioDeviceInfo.TYPE_LINE_ANALOG ||
                it.type == AudioDeviceInfo.TYPE_LINE_DIGITAL ||
                it.type == AudioDeviceInfo.TYPE_AUX_LINE
        }
        if (external != null) {
            val name = extractProductName(external, "External Audio")
            return AudioOutputPayload("external", name, true)
        }

        val speaker = devices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
        if (speaker != null) {
            return AudioOutputPayload("phone_speaker", "Phone Speaker", false)
        }

        return AudioOutputPayload("unavailable", "Audio output unavailable", false)
    }

    private fun extractProductName(info: AudioDeviceInfo, fallback: String): String {
        val raw = info.productName?.toString()?.trim()
        if (raw.isNullOrBlank()) return fallback
        // Ignore generic Android model strings when they just repeat the phone name for built-in
        return raw
    }

    companion object {
        @Volatile
        private var INSTANCE: AudioOutputMonitor? = null

        fun getInstance(context: Context): AudioOutputMonitor {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: AudioOutputMonitor(context.applicationContext).also { INSTANCE = it }
            }
        }
    }
}
