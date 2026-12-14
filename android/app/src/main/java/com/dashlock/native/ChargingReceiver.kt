package com.dashlock.native

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.os.PowerManager
import androidx.core.content.ContextCompat
import com.dashlock.native.models.ChargingStatePayload

class ChargingReceiver(
    private val onChargingChanged: ((ChargingStatePayload) -> Unit)? = null
) : BroadcastReceiver() {

    // Zero-arg constructor required when instantiated by Android manifest <receiver>
    constructor() : this(null)

    override fun onReceive(context: Context, intent: Intent?) {
        val state = readCurrentState(context)
        onChargingChanged?.invoke(state)

        val coordinator = StandByCoordinator.getInstance(context)
        if (intent?.action == Intent.ACTION_POWER_CONNECTED &&
            coordinator.backgroundMonitoringEnabled &&
            coordinator.enabled
        ) {
            try {
                ContextCompat.startForegroundService(
                    context,
                    Intent(context, StandByForegroundService::class.java)
                )
            } catch (_: Exception) {
            }
        }

        coordinator.onChargingStateUpdated(state)
    }

    companion object {
        fun createIntentFilter(): IntentFilter = IntentFilter().apply {
            addAction(Intent.ACTION_BATTERY_CHANGED)
            addAction(Intent.ACTION_POWER_CONNECTED)
            addAction(Intent.ACTION_POWER_DISCONNECTED)
            addAction(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED)
        }

        fun readCurrentState(context: Context): ChargingStatePayload {
            val batteryIntent = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
            val status = batteryIntent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
            val isCharging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
                status == BatteryManager.BATTERY_STATUS_FULL

            val level = batteryIntent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
            val scale = batteryIntent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
            val pct = if (level >= 0 && scale > 0) (level * 100) / scale else 0

            val plugged = batteryIntent?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0
            val chargingType = when (plugged) {
                BatteryManager.BATTERY_PLUGGED_AC -> "ac"
                BatteryManager.BATTERY_PLUGGED_USB -> "usb"
                BatteryManager.BATTERY_PLUGGED_WIRELESS -> "wireless"
                else -> "none"
            }

            val tempTenths = batteryIntent?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) ?: 0
            val tempC = tempTenths / 10.0f

            val powerManager = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
            val batterySaver = powerManager?.isPowerSaveMode ?: false

            return ChargingStatePayload(
                isCharging = isCharging,
                batteryLevel = pct,
                chargingType = chargingType,
                temperatureCelsius = tempC,
                isBatterySaverOn = batterySaver
            )
        }
    }
}
