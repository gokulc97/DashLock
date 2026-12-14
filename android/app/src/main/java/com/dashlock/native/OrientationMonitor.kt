package com.dashlock.native

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import com.dashlock.native.models.OrientationStatePayload
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.sqrt

/**
 * Detects physical device orientation using hardware Accelerometer (gravity vector),
 * completely independent of Android's Auto-Rotate / logical screen lock setting.
 *
 * Classifies:
 * - "portrait"
 * - "landscape_left"
 * - "landscape_right"
 * - "face_up"
 * - "face_down"
 * - "unknown"
 *
 * Applies a configurable stability threshold (stabilityDurationMs) before confirming
 * orientation changes so brief hand movements do not falsely trigger StandBy.
 */
class OrientationMonitor(
    private val context: Context,
    private val onOrientationChanged: (OrientationStatePayload) -> Unit
) : SensorEventListener {

    private val sensorManager = context.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
    private val accelerometer: Sensor? = sensorManager?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
    private val mainHandler = Handler(Looper.getMainLooper())

    @Volatile
    var stabilityDurationMs: Long = 1500L

    private var isRunning = false
    private var candidatePhysicalState: String = "unknown"
    private var candidateStartElapsedMs: Long = 0L
    private var confirmedPhysicalState: String = "portrait"
    private var lastDegrees: Int = 0
    private var pendingConfirmRunnable: Runnable? = null

    fun start() {
        if (isRunning) return
        isRunning = true
        if (accelerometer != null) {
            sensorManager?.registerListener(this, accelerometer, SensorManager.SENSOR_DELAY_NORMAL)
        }
    }

    fun stop() {
        isRunning = false
        pendingConfirmRunnable?.let { mainHandler.removeCallbacks(it) }
        pendingConfirmRunnable = null
        sensorManager?.unregisterListener(this)
    }

    fun getCurrentState(): OrientationStatePayload {
        val isLand = confirmedPhysicalState == "landscape_left" || confirmedPhysicalState == "landscape_right"
        val isFlat = confirmedPhysicalState == "face_up" || confirmedPhysicalState == "face_down"
        return OrientationStatePayload(
            orientation = if (isLand) "landscape" else "portrait",
            physicalState = confirmedPhysicalState,
            rotationDegrees = lastDegrees,
            isFlat = isFlat,
            isStable = true
        )
    }

    override fun onSensorChanged(event: SensorEvent?) {
        if (event?.sensor?.type != Sensor.TYPE_ACCELEROMETER) return
        val x = event.values[0]
        val y = event.values[1]
        val z = event.values[2]

        val norm = sqrt(x * x + y * y + z * z)
        if (norm < 0.5f) return

        val nx = x / norm
        val ny = y / norm
        val nz = z / norm

        // Angle in degrees around Z-axis (0 = upright portrait, 90 = landscape right, 270 = landscape left)
        val angleRad = atan2(-nx.toDouble(), ny.toDouble())
        var deg = Math.toDegrees(angleRad).toInt()
        if (deg < 0) deg += 360
        lastDegrees = deg

        val classified = classifyGravity(nx, ny, nz, deg)
        handleClassification(classified, deg)
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {
        // Not required
    }

    private fun classifyGravity(nx: Float, ny: Float, nz: Float, deg: Int): String {
        // Device lying flat (screen pointing up or down, |nz| > 0.85)
        if (abs(nz) > 0.85f && abs(nx) < 0.45f && abs(ny) < 0.45f) {
            return if (nz > 0f) "face_up" else "face_down"
        }

        // Hysteresis bands for physical landscape vs portrait
        return when {
            deg in 55..125 -> "landscape_right"
            deg in 235..305 -> "landscape_left"
            deg <= 35 || deg >= 325 || deg in 145..215 -> "portrait"
            else -> candidatePhysicalState.takeIf { it != "unknown" } ?: confirmedPhysicalState
        }
    }

    private fun handleClassification(classified: String, deg: Int) {
        if (classified == confirmedPhysicalState) {
            candidatePhysicalState = classified
            pendingConfirmRunnable?.let { mainHandler.removeCallbacks(it) }
            pendingConfirmRunnable = null
            return
        }

        val now = SystemClock.elapsedRealtime()
        if (classified != candidatePhysicalState) {
            candidatePhysicalState = classified
            candidateStartElapsedMs = now
            pendingConfirmRunnable?.let { mainHandler.removeCallbacks(it) }

            val delay = stabilityDurationMs.coerceIn(0L, 10_000L)
            val runnable = Runnable {
                if (isRunning && candidatePhysicalState == classified) {
                    confirmState(classified, deg)
                }
            }
            pendingConfirmRunnable = runnable
            mainHandler.postDelayed(runnable, delay)
        } else if (now - candidateStartElapsedMs >= stabilityDurationMs) {
            pendingConfirmRunnable?.let { mainHandler.removeCallbacks(it) }
            pendingConfirmRunnable = null
            confirmState(classified, deg)
        }
    }

    private fun confirmState(physicalState: String, deg: Int) {
        if (physicalState == confirmedPhysicalState) return
        confirmedPhysicalState = physicalState
        val isLand = physicalState == "landscape_left" || physicalState == "landscape_right"
        val isFlat = physicalState == "face_up" || physicalState == "face_down"

        val payload = OrientationStatePayload(
            orientation = if (isLand) "landscape" else "portrait",
            physicalState = physicalState,
            rotationDegrees = deg,
            isFlat = isFlat,
            isStable = true
        )
        onOrientationChanged(payload)
        StandByCoordinator.getInstance(context).onOrientationUpdated(payload)
    }
}
