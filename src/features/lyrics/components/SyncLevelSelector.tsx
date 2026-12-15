import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useTheme} from '@/core/theme/ThemeContext';
import {LyricsDisplayMode} from '@/core/types';

interface SyncLevelSelectorProps {
  mode: LyricsDisplayMode;
  onChange: (mode: LyricsDisplayMode) => void;
  isEstimated?: boolean;
  compact?: boolean;
}

const MODES: Array<{id: LyricsDisplayMode; label: string}> = [
  {id: 'line', label: 'LINE'},
  {id: 'word', label: 'WORD'},
  {id: 'syllable', label: 'SYLLABLE'},
  {id: 'phoneme', label: 'PHONEME'},
];

export const SyncLevelSelector: React.FC<SyncLevelSelectorProps> = ({
  mode,
  onChange,
  isEstimated = false,
  compact = false,
}) => {
  const theme = useTheme();

  return (
    <View style={styles.wrapper}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={[
          styles.track,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.cardBorder,
          },
        ]}>
        {MODES.map(item => {
          const active = mode === item.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{selected: active}}
              onPress={() => onChange(item.id)}
              style={[
                compact ? styles.segmentCompact : styles.segment,
                active && {backgroundColor: theme.accent},
              ]}>
              <Text
                style={[
                  compact ? styles.labelCompact : styles.label,
                  {color: active ? '#FFFFFF' : theme.textSecondary},
                ]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {isEstimated && mode !== 'line' ? (
        <View style={[styles.estBadge, {borderColor: theme.cardBorder}]}>
          <Text style={[styles.estText, {color: theme.textMuted}]}>EST</Text>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: 5,
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 99,
    borderWidth: 1,
    padding: 2,
    gap: 2,
  },
  segmentCompact: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 99,
  },
  segment: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  labelCompact: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  estBadge: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  estText: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});
