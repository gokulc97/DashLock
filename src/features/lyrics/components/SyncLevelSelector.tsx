import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useTheme} from '@/core/theme/ThemeContext';
import {LyricsDisplayMode} from '@/core/types';
import {SYNC_MODE_CYCLE} from '../synchronization/lyricsModeController';

interface SyncLevelSelectorProps {
  mode: LyricsDisplayMode;
  onChange: (mode: LyricsDisplayMode) => void;
}

/**
 * Refined typography-forward mode selector for Full Lyrics screen.
 * Syncs with Dashboard via shared persisted `lyricsDisplayMode` setting.
 */
export const SyncLevelSelector: React.FC<SyncLevelSelectorProps> = ({
  mode,
  onChange,
}) => {
  const theme = useTheme();

  return (
    <View style={styles.row}>
      {SYNC_MODE_CYCLE.map(item => {
        const active = mode === item;
        return (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{selected: active}}
            hitSlop={8}
            onPress={() => onChange(item)}
            style={styles.tab}>
            <Text
              style={[
                styles.label,
                {color: active ? theme.accent : theme.textMuted},
              ]}>
              {item.toUpperCase()}
            </Text>
            <View
              style={[
                styles.indicator,
                {backgroundColor: active ? theme.accent : 'transparent'},
              ]}
            />
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  tab: {
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 1,
  },
  indicator: {
    marginTop: 4,
    width: 18,
    height: 2,
    borderRadius: 1,
  },
});
