import React from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';

export const LyricsDetailsScreen: React.FC = () => {
  const theme = useTheme();
  const doc = useLyricsStore(s => s.document);
  const fromCache = useLyricsStore(s => s.fromCache);

  return (
    <ScrollView
      style={[styles.container, {backgroundColor: theme.background}]}
      contentContainerStyle={styles.content}>
      <Text style={[styles.heading, {color: theme.textPrimary}]}>Lyrics Metadata & Sync Info</Text>

      {!doc ? (
        <Text style={{color: theme.textSecondary}}>No lyrics currently loaded.</Text>
      ) : (
        <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
          <InfoRow label="Track" value={doc.title} />
          <InfoRow label="Artist" value={doc.artist} />
          <InfoRow label="Album" value={doc.album || '—'} />
          <InfoRow label="Provider" value={doc.provider.toUpperCase()} />
          <InfoRow label="Sync Level" value={doc.syncLevel.toUpperCase()} />
          <InfoRow label="Timing Provenance" value={(doc.timingSource ?? 'native').toUpperCase()} />
          <InfoRow label="Alignment Confidence" value={doc.confidenceCategory ?? 'High'} />
          <InfoRow label="Match Confidence" value={`${Math.round(doc.confidence * 100)}%`} />
          <InfoRow label="Language" value={doc.language} />
          <InfoRow label="Line Count" value={String(doc.lines.length)} />
          <InfoRow label="Source" value={fromCache ? 'Offline SQLite Cache' : 'Live Network'} />
          {doc.processingStatus ? (
            <InfoRow label="Validation" value={doc.processingStatus} />
          ) : null}
        </View>
      )}
    </ScrollView>
  );
};

const InfoRow: React.FC<{label: string; value: string}> = ({label, value}) => {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Text style={{color: theme.textSecondary, fontSize: 14}}>{label}</Text>
      <Text style={{color: theme.textPrimary, fontSize: 14, fontWeight: '700'}}>{value}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: spacing.lg, paddingTop: 42, gap: 16},
  heading: {fontSize: 24, fontWeight: '900'},
  card: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 12},
  row: {flexDirection: 'row', justifyContent: 'space-between'},
});
