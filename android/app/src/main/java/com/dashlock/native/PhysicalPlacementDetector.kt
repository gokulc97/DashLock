package com.dashlock.native

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.SystemClock
import com.dashlock.native.models.PlacementStatePayload
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.sqrt

/**
 * Multi-sensor PhysicalPlacementDetector combining:
 * - TYPE_GRAVITY (or TYPE_ACCELEROMETER fallback) for physical orientation
 * - TYPE_GYROSCOPE for angular velocity (distinguishes hand-held micro-rotation from table rest)
 * - TYPE_LINEAR_ACCELERATION (or high-pass accel) for linear motion variance
 *
 * Uses adaptive sampling rates to conserve battery:
 * - IDLE: unregistered when charger is disconnected
 * - MONITORING: SENSOR_DELAY_NORMAL
 * - VERIFYING: SENSOR_DELAY_UI during stability window
 */
class PhysicalPlacementDetector(
    context: Context,
    private val onPlacementUpdated: (PlacementStatePayload) -> Unit
) : SensorEventListener {

    enum class SamplingMode { IDLE, MONITORING, VERIFYING }

    private val sensorManager = context.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
    private val gravitySensor: Sensor? =
        sensorManager?.getDefaultSensor(Sensor.TYPE_GRAVITY)
            ?: sensorManager?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
    private val gyroSensor: Sensor? = sensorManager?.getDefaultSensor(Sensor.TYPE_GYROSCOPE)
    private val linearAccelSensor: Sensor? = sensorManager?.getDefaultSensor(Sensor.TYPE_LINEAR_ACCELERATION)

    // Configurable thresholds
    @Volatile var stabilityDurationMs: Long = 2000L
    @Volatile var angularVelocityThreshold: Float = 0.08f // rad/s RMS
    @Volatile var accelVarianceThreshold: Float = 0.06f // (m/s^2)^2
    @Volatile var orientationToleranceDeg: Int = 30 // +/- degrees around 90/270
    @Volatile var pickupAccelThreshold: Float = 1.15f // m/s^2 spike for pickup detection
    @Volatile var pickupGyroThreshold: Float = 0.45f // rad/s spike for pickup detection

    private var currentMode: SamplingMode = SamplingMode.IDLE
    private var lastEmitMs: Long = 0L

    // Rolling sensor windows (ring buffers)
    private val windowSize = 20
    private val linearMags = FloatArray(windowSize)
    private var linearIdx = 0
    private var linearCount = 0

    private val gyroMags = FloatArray(windowSize)
    private var gyroIdx = 0
    private var gyroCount = 0

    private var lastGravity = floatArrayOf(0f, 9.81f, 0f)
    private var lastDegrees = 0
    private var lastBaseOrientation = "PORTRAIT"
    private var stableStartElapsedMs = 0L
    private var lastPayload = PlacementStatePayload(
        classification = "UNKNOWN",
        orientation = "portrait",
        isLandscape = false,
        isStablePlaced = false,
        isMoving = false,
        confidence = 0f,
        rotationDegrees = 0,
        angularVelocityRms = 0f,
        linearAccelVariance = 0f,
        timestampMs = 0L
    )

    fun setSamplingMode(mode: SamplingMode) {
        if (mode == currentMode) return
        currentMode = mode
        sensorManager?.unregisterListener(this)

        if (mode == SamplingMode.IDLE) {
            resetWindows()
            return
        }

        val delay = if (mode == SamplingMode.VERIFYING) {
            SensorManager.SENSOR_DELAY_UI
        } else {
            SensorManager.SENSOR_DELAY_NORMAL
        }

        gravitySensor?.let { sensorManager?.registerListener(this, it, delay) }
        gyroSensor?.let { sensorManager?.registerListener(this, it, delay) }
        linearAccelSensor?.let { sensorManager?.registerListener(this, it, delay) }
    }

    fun getCurrentPlacement(): PlacementStatePayload = lastPayload

    private fun resetWindows() {
        linearIdx = 0
        linearCount = 0
        gyroIdx = 0
        gyroCount = 0
        stableStartElapsedMs = 0L
    }

    override fun onSensorChanged(event: SensorEvent?) {
        if (event == null) return
        when (event.sensor.type) {
            Sensor.TYPE_GRAVITY, Sensor.TYPE_ACCELEROMETER -> {
                val x = event.values[0]
                val y = event.values[1]
                val z = event.values[2]
                // Low-pass filter if raw accelerometer
                if (event.sensor.type == Sensor.TYPE_ACCELEROMETER) {
                    val alpha = 0.8f
                    lastGravity[0] = alpha * lastGravity[0] + (1 - alpha) * x
                    lastGravity[1] = alpha * lastGravity[1] + (1 - alpha) * y
                    lastGravity[2] = alpha * lastGravity[2] + (1 - alpha) * z
                    // Fallback linear accel if dedicated sensor is absent
                    if (linearAccelSensor == null) {
                        val lx = x - lastGravity[0]
                        val ly = y - lastGravity[1]
                        val lz = z - lastGravity[2]
                        pushLinearSample(sqrt(lx * lx + ly * ly + lz * lz))
                    }
                } else {
                    lastGravity[0] = x
                    lastGravity[1] = y
                    lastGravity[2] = z
                }
                evaluatePlacement()
            }
            Sensor.TYPE_LINEAR_ACCELERATION -> {
                val mag = sqrt(
                    event.values[0] * event.values[0] +
                        event.values[1] * event.values[1] +
                        event.values[2] * event.values[2]
                )
                pushLinearSample(mag)
                evaluatePlacement()
            }
            Sensor.TYPE_GYROSCOPE -> {
                val mag = sqrt(
                    event.values[0] * event.values[0] +
                        event.values[1] * event.values[1] +
                        event.values[2] * event.values[2]
                )
                pushGyroSample(mag)
                evaluatePlacement()
            }
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {
        // Not required
    }

    private fun pushLinearSample(mag: Float) {
        linearMags[linearIdx] = mag
        linearIdx = (linearIdx + 1) % windowSize
        if (linearCount < windowSize) linearCount++
    }

    private fun pushGyroSample(mag: Float) {
        gyroMags[gyroIdx] = mag
        gyroIdx = (gyroIdx + 1) % windowSize
        if (gyroCount < windowSize) gyroCount++
    }

    private fun computeLinearVariance(): Float {
        if (linearCount < 3) return 0f
        var sum = 0f
        for (i in 0 until linearCount) sum += linearMags[i]
        val mean = sum / linearCount
        var sq = 0f
        for (i in 0 until linearCount) {
            val d = linearMags[i] - mean
            sq += d * d
        }
        return sq / linearCount
    }

    private fun computeGyroRms(): Float {
        if (gyroCount == 0) return 0f
        var sq = 0f
        for (i in 0 until gyroCount) {
            sq += gyroMags[i] * gyroMags[i]
        }
        return sqrt(sq / gyroCount)
    }

    private fun computeLatestLinearMag(): Float {
        if (linearCount == 0) return 0f
        val idx = (linearIdx - 1 + windowSize) % windowSize
        return linearMags[idx]
    }

    private fun computeLatestGyroMag(): Float {
        if (gyroCount == 0) return 0f
        val idx = (gyroIdx - 1 + windowSize) % windowSize
        return gyroMags[idx]
    }

    private fun evaluatePlacement() {
        val gx = lastGravity[0]
        val gy = lastGravity[1]
        val gz = lastGravity[2]
        val norm = sqrt(gx * gx + gy * gy + gz * gz)
        if (norm < 1f) return

        val nx = gx / norm
        val ny = gy / norm
        val nz = gz / norm

        val angleRad = atan2(-nx.toDouble(), ny.toDouble())
        var deg = Math.toDegrees(angleRad).toInt()
        if (deg < 0) deg += 360
        lastDegrees = deg

        val tol = orientationToleranceDeg.coerceIn(15, 42)
        val baseOrientation = when {
            abs(nz) > 0.88f && abs(nx) < 0.42f && abs(ny) < 0.42f ->
                if (nz > 0f) "FACE_UP" else "FACE_DOWN"
            deg in (90 - tol)..(90 + tol) -> "LANDSCAPE_RIGHT"
            deg in (270 - tol)..(270 + tol) -> "LANDSCAPE_LEFT"
            deg <= tol || deg >= (360 - tol) || deg in (180 - tol)..(180 + tol) -> "PORTRAIT"
            else -> lastBaseOrientation
        }
        lastBaseOrientation = baseOrientation

        val isLandscape = baseOrientation == "LANDSCAPE_LEFT" || baseOrientation == "LANDSCAPE_RIGHT"
        val accelVar = computeLinearVariance()
        val gyroRms = computeGyroRms()
        val latestLin = computeLatestLinearMag()
        val latestGyro = computeLatestGyroMag()

        val isMovingNow =
            latestLin > pickupAccelThreshold ||
                latestGyro > pickupGyroThreshold ||
                accelVar > accelVarianceThreshold ||
                (gyroSensor != null && gyroRms > angularVelocityThreshold)

        val now = SystemClock.elapsedRealtime()
        if (isMovingNow || !isLandscape) {
            stableStartElapsedMs = 0L
        } else if (stableStartElapsedMs == 0L) {
            stableStartElapsedMs = now
        }

        val stableElapsed = if (stableStartElapsedMs > 0L) now - stableStartElapsedMs else 0L
        val isStablePlaced = isLandscape && !isMovingNow && stableElapsed >= stabilityDurationMs

        val classification = when {
            isMovingNow -> "MOVING"
            isStablePlaced -> "STABLE_PLACED"
            else -> baseOrientation
        }

        // Confidence score combines orientation stillness, gyro stillness, and dwell time
        val gyroScore = if (gyroSensor != null) (1f - (gyroRms / (angularVelocityThreshold * 2f))).coerceIn(0f, 1f) else 0.7f
        val accelScore = (1f - (accelVar / (accelVarianceThreshold * 2f))).coerceIn(0f, 1f)
        val timeScore = if (stabilityDurationMs > 0) (stableElapsed.toFloat() / stabilityDurationMs.toFloat()).coerceIn(0f, 1f) else 1f
        val confidence = if (!isLandscape || isMovingNow) 0f else ((gyroScore * 0.4f) + (accelScore * 0.35f) + (timeScore * 0.25f)).coerceIn(0f, 1f)

        val payload = PlacementStatePayload(
            classification = classification,
            orientation = if (isLandscape) "landscape" else "portrait",
            isLandscape = isLandscape,
            isStablePlaced = isStablePlaced,
            isMoving = isMovingNow,
            confidence = confidence,
            rotationDegrees = deg,
            angularVelocityRms = gyroRms,
            linearAccelVariance = accelVar,
            timestampMs = System.currentTimeMillis()
        )

        val changed =
            payload.classification != lastPayload.classification ||
                payload.isStablePlaced != lastPayload.isStablePlaced ||
                payload.isMoving != lastPayload.isMoving ||
                (System.currentTimeMillis() - lastEmitMs > 450L)

        lastPayload = payload
        if (changed) {
            lastEmitMs = System.currentTimeMillis()
            onPlacementUpdated(payload)
        }
    }
}
