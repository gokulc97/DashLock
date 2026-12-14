import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {ClockFaces} from '@/features/clock/components/ClockFaces';

export const ClockWidget: React.FC<{compact?: boolean}> = ({compact = true}) => {
  const theme = useTheme();
  const clockStyle = useSettingsStore(s => s.clockStyle);
  const showSeconds = useSettingsStore(s => s.showSeconds);
  const use24Hour = useSettingsStore(s => s.use24Hour);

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
      <ClockFaces
        styleType={clockStyle}
        showSeconds={showSeconds}
        use24Hour={use24Hour}
        compact={compact}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderWidth: 1,
    padding: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
