import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useSystemStore} from '@/app/store/useSystemStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';

export const SystemInfoWidget: React.FC = () => {
  const theme = useTheme();
  const charging = useSystemStore(s => s.charging);
  const isWifi = useSystemStore(s => s.isWifiConnected);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.cardBorder,
          borderRadius: radii.lg,
        },
      ]}>
      <Text style={[styles.header, {color: theme.textMuted}]}>SYSTEM</Text>
      <View style={styles.row}>
        <Text style={[styles.label, {color: theme.textSecondary}]}>Battery</Text>
        <Text style={[styles.val, {color: charging.isCharging ? theme.success : theme.textPrimary}]}>
          {charging.batteryLevel}% ({charging.isCharging ? charging.chargingType.toUpperCase() : 'Discharging'})
        </Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.label, {color: theme.textSecondary}]}>Temp</Text>
        <Text style={[styles.val, {color: theme.textPrimary}]}>
          {charging.temperatureCelsius.toFixed(1)}°C
        </Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.label, {color: theme.textSecondary}]}>Wi-Fi</Text>
        <Text style={[styles.val, {color: isWifi ? theme.success : theme.warning}]}>
          {isWifi ? 'Connected' : 'Offline'}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderWidth: 1,
    padding: spacing.md,
    justifyContent: 'space-between',
  },
  header: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 13,
  },
  val: {
    fontSize: 13,
    fontWeight: '700',
  },
});
