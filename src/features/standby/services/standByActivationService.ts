import {StandByActivationMode} from '@/core/types';
import {NativeChargingState, NativeOrientationState} from '@/native/android/types';

export function shouldTriggerStandBy(params: {
  enabled: boolean;
  mode: StandByActivationMode;
  charging: NativeChargingState;
  orientation: NativeOrientationState;
}): boolean {
  if (!params.enabled) return false;
  switch (params.mode) {
    case 'charging_and_landscape':
      return params.charging.isCharging && params.orientation.orientation === 'landscape';
    case 'charging_only':
      return params.charging.isCharging;
    case 'landscape_only':
      return params.orientation.orientation === 'landscape';
    case 'manual':
      return false;
  }
}
