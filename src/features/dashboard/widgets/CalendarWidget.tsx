import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';

export const CalendarWidget: React.FC = () => {
  const theme = useTheme();
  const now = new Date();
  const month = now.toLocaleDateString(undefined, {month: 'long'}).toUpperCase();
  const weekday = now.toLocaleDateString(undefined, {weekday: 'long'});
  const day = now.getDate();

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
      <Text style={[styles.month, {color: theme.accent}]}>{month}</Text>
      <Text style={[styles.day, {color: theme.textPrimary}]}>{day}</Text>
      <Text style={[styles.weekday, {color: theme.textSecondary}]}>{weekday}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderWidth: 1,
    padding: spacing.md,
    justifyContent: 'center',
  },
  month: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  day: {
    fontSize: 44,
    fontWeight: '800',
    lineHeight: 48,
  },
  weekday: {
    fontSize: 14,
    fontWeight: '600',
  },
});
