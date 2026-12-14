import React, {useEffect, useState} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import Svg, {Circle, Line} from 'react-native-svg';
import {useTheme} from '@/core/theme/ThemeContext';
import {ClockFaceStyle} from '@/core/types';
import {formatClockTime} from '@/core/utils/formatTime';

interface ClockFacesProps {
  styleType: ClockFaceStyle;
  showSeconds: boolean;
  use24Hour: boolean;
  compact?: boolean;
}

export const ClockFaces: React.FC<ClockFacesProps> = ({
  styleType,
  showSeconds,
  use24Hour,
  compact = false,
}) => {
  const theme = useTheme();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), showSeconds ? 1000 : 15_000);
    return () => clearInterval(interval);
  }, [showSeconds]);

  const timeStr = formatClockTime(now, showSeconds, use24Hour);
  const dateStr = now.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  if (styleType === 'analog') {
    const size = compact ? 132 : 180;
    const center = size / 2;
    const radius = center - 8;
    const hours = now.getHours() % 12 + now.getMinutes() / 60;
    const minutes = now.getMinutes() + now.getSeconds() / 60;
    const seconds = now.getSeconds();

    const hourAngle = (hours * 30 - 90) * (Math.PI / 180);
    const minAngle = (minutes * 6 - 90) * (Math.PI / 180);
    const secAngle = (seconds * 6 - 90) * (Math.PI / 180);

    return (
      <View style={styles.center}>
        <Svg width={size} height={size}>
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={theme.cardBorder}
            strokeWidth={3}
            fill={theme.surfaceElevated}
          />
          <Line
            x1={center}
            y1={center}
            x2={center + Math.cos(hourAngle) * (radius * 0.52)}
            y2={center + Math.sin(hourAngle) * (radius * 0.52)}
            stroke={theme.textPrimary}
            strokeWidth={5}
            strokeLinecap="round"
          />
          <Line
            x1={center}
            y1={center}
            x2={center + Math.cos(minAngle) * (radius * 0.76)}
            y2={center + Math.sin(minAngle) * (radius * 0.76)}
            stroke={theme.textSecondary}
            strokeWidth={3.5}
            strokeLinecap="round"
          />
          {showSeconds && (
            <Line
              x1={center}
              y1={center}
              x2={center + Math.cos(secAngle) * (radius * 0.85)}
              y2={center + Math.sin(secAngle) * (radius * 0.85)}
              stroke={theme.accent}
              strokeWidth={1.8}
              strokeLinecap="round"
            />
          )}
          <Circle cx={center} cy={center} r={4} fill={theme.accent} />
        </Svg>
        <Text style={[styles.dateText, {color: theme.textSecondary}]}>{dateStr}</Text>
      </View>
    );
  }

  if (styleType === 'flip') {
    const [hh, mm] = timeStr.split(':');
    return (
      <View style={styles.center}>
        <View style={styles.flipRow}>
          <View style={[styles.flipCard, {backgroundColor: theme.surfaceElevated, borderColor: theme.cardBorder}]}>
            <Text style={[styles.flipDigit, {color: theme.textPrimary, fontSize: compact ? 42 : 62}]}>
              {hh}
            </Text>
          </View>
          <Text style={[styles.flipColon, {color: theme.accent}]}>:</Text>
          <View style={[styles.flipCard, {backgroundColor: theme.surfaceElevated, borderColor: theme.cardBorder}]}>
            <Text style={[styles.flipDigit, {color: theme.textPrimary, fontSize: compact ? 42 : 62}]}>
              {mm}
            </Text>
          </View>
        </View>
        <Text style={[styles.dateText, {color: theme.textSecondary}]}>{dateStr}</Text>
      </View>
    );
  }

  return (
    <View style={styles.center}>
      <Text
        style={[
          styles.digitalTime,
          {
            color: styleType === 'minimal' ? theme.textPrimary : theme.accent,
            fontSize: compact ? 46 : 74,
            fontWeight: styleType === 'minimal' ? '300' : '800',
          },
        ]}>
        {timeStr}
      </Text>
      <Text style={[styles.dateText, {color: theme.textSecondary}]}>{dateStr}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitalTime: {
    letterSpacing: -2,
    includeFontPadding: false,
  },
  dateText: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 6,
    letterSpacing: 0.4,
  },
  flipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flipCard: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  flipDigit: {
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  flipColon: {
    fontSize: 42,
    fontWeight: '800',
  },
});
