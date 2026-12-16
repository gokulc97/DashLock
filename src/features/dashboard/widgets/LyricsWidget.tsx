import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {SynchronizedLyricsView} from '@/features/lyrics/components/SynchronizedLyricsView';
import {
  cycleNextSyncMode,
  switchLyricsDisplayMode,
} from '@/features/lyrics/synchronization/lyricsModeController';

interface LyricsWidgetProps {
  onOpenFullScreen?: () => void;
}

export const LyricsWidget: React.FC<LyricsWidgetProps> = ({onOpenFullScreen}) => {
  const theme = useTheme();
  const document = useLyricsStore(s => s.document);
  const syncState = useLyricsStore(s => s.syncState);
  const isLoading = useLyricsStore(s => s.isLoading);
  const error = useLyricsStore(s => s.error);
  const lyricsStyle = useSettingsStore(s => s.lyricsStyle);
  const presentation = useSettingsStore(s => s.lyricsPresentation);
  const displayMode = useSettingsStore(s => s.lyricsDisplayMode);

  const hasVisibleLyrics = Boolean(document && document.lines.length > 0 && !error && !isLoading);

  const handleCycleMode = () => {
    switchLyricsDisplayMode(cycleNextSyncMode(displayMode));
  };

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
      <View style={styles.header}>
        {hasVisibleLyrics ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Lyrics synchronization mode"
            accessibilityValue={{text: displayMode.toUpperCase()}}
            hitSlop={10}
            onPress={handleCycleMode}
            style={styles.modeToggle}>
            <Text style={[styles.modeText, {color: theme.accent}]}>
              {displayMode.toUpperCase()}
            </Text>
          </Pressable>
        ) : (
          <View />
        )}

        {onOpenFullScreen ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open Full Lyrics"
            hitSlop={10}
            onPress={onOpenFullScreen}
            style={styles.expandBtn}>
            <Text style={[styles.expandArrow, {color: theme.textSecondary}]}>↗</Text>
          </Pressable>
        ) : null}
      </View>

      <SynchronizedLyricsView
        document={document}
        syncState={syncState}
        styleSettings={lyricsStyle}
        presentation={presentation}
        displayMode={displayMode}
        isLoading={isLoading}
        error={error}
        compact
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderWidth: 1,
    padding: spacing.sm,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingTop: 4,
    paddingBottom: 4,
    minHeight: 28,
  },
  modeToggle: {
    paddingVertical: 3,
    paddingRight: 8,
  },
  modeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  expandBtn: {
    paddingVertical: 2,
    paddingLeft: 8,
  },
  expandArrow: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 18,
  },
});
