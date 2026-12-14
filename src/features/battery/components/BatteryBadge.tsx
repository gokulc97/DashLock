import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useSystemStore} from '@/app/store/useSystemStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii} from '@/core/theme/tokens';

export const BatteryBadge: React.FC = () => {
  const theme = useTheme();
  const charging = useSystemStore(s => s.charging);

  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.cardBorder,
          borderRadius: radii.pill,
        },
      ]}>
      <Text style={[styles.text, {color: charging.isCharging ? theme.success : theme.textPrimary}]}>
        {charging.isCharging ? '⚡ ' : ''}
        {charging.batteryLevel}%
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
  },
  text: {
    fontSize: 13,
    fontWeight: '700',
  },
});
