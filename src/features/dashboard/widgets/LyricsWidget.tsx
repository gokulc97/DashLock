import React, {useMemo} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {LyricsDisplayMode} from '@/core/types';
import {SyncLevelSelector} from '@/features/lyrics/components/SyncLevelSelector';
import {SynchronizedLyricsView} from '@/features/lyrics/components/SynchronizedLyricsView';
import {resolveLyricsHierarchyForDisplay} from '@/features/lyrics/synchronization/lyricsHierarchyResolver';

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
  const updateSettings = useSettingsStore(s => s.updateSettings);

  const resolved = useMemo(
    () => resolveLyricsHierarchyForDisplay(document, displayMode),
    [document, displayMode],
  );

  const handleModeChange = (nextMode: LyricsDisplayMode) => {
    updateSettings({lyricsDisplayMode: nextMode});
    useLyricsStore.getState().recomputeForMode(nextMode);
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
        <SyncLevelSelector
          mode={displayMode}
          onChange={handleModeChange}
          isEstimated={resolved.hasEstimatedTimings}
          compact
        />
        {onOpenFullScreen && (
          <Pressable onPress={onOpenFullScreen} style={styles.expandBtn}>
            <Text style={[styles.expand, {color: theme.textSecondary}]}>Expand ↗</Text>
          </Pressable>
        )}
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
    paddingHorizontal: 4,
    paddingTop: 4,
    paddingBottom: 6,
    gap: 8,
  },
  expandBtn: {
    flexShrink: 0,
    paddingVertical: 4,
    paddingLeft: 6,
  },
  expand: {
    fontSize: 12,
    fontWeight: '600',
  },
});
