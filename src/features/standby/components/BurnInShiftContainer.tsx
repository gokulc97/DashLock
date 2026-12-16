import React, {useEffect, useState} from 'react';
import {StyleProp, View, ViewStyle} from 'react-native';

interface BurnInShiftContainerProps {
  enabled: boolean;
  intervalMs?: number;
  maxOffsetPx?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

const OFFSETS = [
  {x: 0, y: 0},
  {x: 3, y: 2},
  {x: -2, y: 3},
  {x: -3, y: -2},
  {x: 2, y: -3},
];

/**
 * Subtle pixel-shift container to prevent static OLED/AMOLED burn-in during
 * long-running overnight StandBy sessions.
 */
export const BurnInShiftContainer: React.FC<BurnInShiftContainerProps> = ({
  enabled,
  intervalMs = 60_000,
  maxOffsetPx = 4,
  style,
  children,
}) => {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setStep(0);
      return;
    }
    const timer = setInterval(() => {
      setStep(prev => (prev + 1) % OFFSETS.length);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [enabled, intervalMs]);

  const offset = OFFSETS[step] ?? {x: 0, y: 0};
  const scale = maxOffsetPx / 4;

  return (
    <View
      style={[
        style,
        enabled
          ? {
              transform: [
                {translateX: offset.x * scale},
                {translateY: offset.y * scale},
              ],
            }
          : undefined,
      ]}>
      {children}
    </View>
  );
};
