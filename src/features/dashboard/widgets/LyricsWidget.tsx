import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {SynchronizedLyricsView} from '@/features/lyrics/components/SynchronizedLyricsView';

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
        <Text style={[styles.badge, {color: theme.accent}]}>
          {document ? `${document.syncLevel.toUpperCase()} SYNC` : 'LYRICS'}
        </Text>
        {onOpenFullScreen && (
          <Pressable onPress={onOpenFullScreen}>
            <Text style={[styles.expand, {color: theme.textSecondary}]}>Expand ↗</Text>
          </Pressable>
        )}
      </View>
      <SynchronizedLyricsView
        document={document}
        syncState={syncState}
        styleSettings={lyricsStyle}
        presentation={presentation}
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
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingTop: 4,
  },
  badge: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  expand: {
    fontSize: 12,
    fontWeight: '600',
  },
});
