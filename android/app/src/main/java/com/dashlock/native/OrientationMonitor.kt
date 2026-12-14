package com.dashlock.native

import android.content.Context
import android.content.res.Configuration
import android.hardware.SensorManager
import android.view.OrientationEventListener
import com.dashlock.native.models.OrientationStatePayload

/**
 * Monitors device orientation with hysteresis to avoid rapid landscape/portrait flicker
 * when the phone sits near 45 degrees on a charging stand.
 */
class OrientationMonitor(
    private val context: Context,
    private val onOrientationChanged: (OrientationStatePayload) -> Unit
) {
    private var lastOrientation: String? = null

    private val listener = object : OrientationEventListener(context, SensorManager.SENSOR_DELAY_NORMAL) {
        override fun onOrientationChanged(degrees: Int) {
            if (degrees == ORIENTATION_UNKNOWN) {
                emitIfChanged("portrait", 0, true)
                return
            }

            // Hysteresis bands: landscape around 90 (60..120) or 270 (240..300)
            val isLandscape = (degrees in 60..120) || (degrees in 240..300)
            val isPortrait = (degrees <= 30 || degrees >= 330) || (degrees in 150..210)

            val resolved = when {
                isLandscape -> "landscape"
                isPortrait -> "portrait"
                else -> lastOrientation ?: getSystemOrientation()
            }

            emitIfChanged(resolved, degrees, false)
        }
    }

    fun start() {
        emitIfChanged(getSystemOrientation(), 0, false)
        if (listener.canDetectOrientation()) {
            listener.enable()
        }
    }

    fun stop() {
        listener.disable()
    }

    fun getCurrentState(): OrientationStatePayload {
        val current = lastOrientation ?: getSystemOrientation()
        return OrientationStatePayload(current, 0, false)
    }

    private fun getSystemOrientation(): String {
        val configOrientation = context.resources.configuration.orientation
        return if (configOrientation == Configuration.ORIENTATION_LANDSCAPE) "landscape" else "portrait"
    }

    private fun emitIfChanged(orientation: String, degrees: Int, isFlat: Boolean) {
        if (orientation != lastOrientation) {
            lastOrientation = orientation
            val payload = OrientationStatePayload(orientation, degrees, isFlat)
            onOrientationChanged(payload)
            StandByCoordinator.getInstance(context).onOrientationUpdated(payload)
        }
    }
}
