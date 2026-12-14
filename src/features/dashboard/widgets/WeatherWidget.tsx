import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useWeatherStore} from '@/app/store/useWeatherStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';

export const WeatherWidget: React.FC = () => {
  const theme = useTheme();
  const data = useWeatherStore(s => s.data);
  const isLoading = useWeatherStore(s => s.isLoading);
  const error = useWeatherStore(s => s.error);
  const unit = useSettingsStore(s => s.weatherUnit);

  const formatTemp = (c: number) =>
    unit === 'F' ? `${Math.round((c * 9) / 5 + 32)}°F` : `${c}°C`;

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
      {isLoading && !data ? (
        <Text style={[styles.muted, {color: theme.textSecondary}]}>Loading weather…</Text>
      ) : !data ? (
        <Text style={[styles.muted, {color: theme.textSecondary}]}>{error || 'Weather unavailable'}</Text>
      ) : (
        <>
          <View style={styles.top}>
            <View>
              <Text style={[styles.city, {color: theme.textSecondary}]}>{data.city}</Text>
              <Text style={[styles.temp, {color: theme.textPrimary}]}>
                {formatTemp(data.temperatureC)}
              </Text>
              <Text style={[styles.cond, {color: theme.accent}]}>{data.condition}</Text>
            </View>
            <View style={styles.rightStats}>
              <Text style={[styles.stat, {color: theme.textSecondary}]}>
                H {formatTemp(data.dailyHighC)} · L {formatTemp(data.dailyLowC)}
              </Text>
              <Text style={[styles.stat, {color: theme.textMuted}]}>
                Humidity {data.humidityPercent}%
              </Text>
              <Text style={[styles.stat, {color: theme.textMuted}]}>
                Wind {data.windSpeedKmh} km/h
              </Text>
            </View>
          </View>
          <View style={styles.sunRow}>
            <Text style={[styles.sunText, {color: theme.textMuted}]}>☀ Rise {data.sunrise}</Text>
            <Text style={[styles.sunText, {color: theme.textMuted}]}>☾ Set {data.sunset}</Text>
          </View>
        </>
      )}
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
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  city: {
    fontSize: 13,
    fontWeight: '700',
  },
  temp: {
    fontSize: 38,
    fontWeight: '800',
  },
  cond: {
    fontSize: 14,
    fontWeight: '600',
  },
  rightStats: {
    alignItems: 'flex-end',
    gap: 3,
  },
  stat: {
    fontSize: 12,
    fontWeight: '500',
  },
  sunRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  sunText: {
    fontSize: 12,
    fontWeight: '600',
  },
  muted: {
    fontSize: 14,
    textAlign: 'center',
  },
});
