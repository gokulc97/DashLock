import React, {useRef, useState} from 'react';
import {ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {RootStackParamList} from '@/app/navigation/types';
import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useMusicStore} from '@/app/store/useMusicStore';
import {useSafeInsets} from '@/core/hooks/useSafeInsets';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {SourceCodePreviewModal} from '../components/SourceCodePreviewModal';
import {fromLyricsDocumentToCanonical} from '../canonical/lyricsJsonParser';
import {lyricsDownloadService} from '../services/lyricsDownloadService';
import {lyricsExportService} from '../services/lyricsExportService';
import {
  extractSourceRawFile,
  SourceRawFileDescriptor,
} from '../services/lyricsPhonemeExportConverter';
import {lyricsSearchService, ProviderSearchCardState} from '../services/lyricsSearchService';

type Props = NativeStackScreenProps<RootStackParamList, 'LyricsSearch'>;

export const LyricsSearchScreen: React.FC<Props> = ({navigation}) => {
  const theme = useTheme();
  const insets = useSafeInsets();
  const session = useMusicStore(s => s.session);
  const setDocument = useLyricsStore(s => s.setDocument);

  const [title, setTitle] = useState(session?.title ?? '');
  const [artist, setArtist] = useState(session?.artist ?? '');
  const [album, setAlbum] = useState(session?.album ?? '');
  const [cards, setCards] = useState<ProviderSearchCardState[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [sourcePreviewDesc, setSourcePreviewDesc] = useState<SourceRawFileDescriptor | null>(null);
  const [downloadingSource, setDownloadingSource] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const handleSearch = async () => {
    if (!title.trim() || !artist.trim()) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsSearching(true);
    setFeedback(null);
    try {
      await lyricsSearchService.searchAllProviders(
        {
          title: title.trim(),
          artist: artist.trim(),
          album: album.trim() || undefined,
          durationMs: session?.durationMs,
        },
        nextCards => setCards(nextCards),
        controller.signal,
      );
    } finally {
      if (!controller.signal.aborted) setIsSearching(false);
    }
  };

  const handleDownload = async (doc: Parameters<typeof lyricsDownloadService.downloadProviderDocument>[0]) => {
    try {
      const res = await lyricsDownloadService.downloadProviderDocument(doc);
      setFeedback(`Downloaded: ${res.filename}`);
      Alert.alert('Downloaded Offline', `Saved to ${res.filePath}`);
    } catch (e) {
      Alert.alert('Download Failed', (e as Error).message);
    }
  };

  const handleExport = async (doc: Parameters<typeof fromLyricsDocumentToCanonical>[0]) => {
    try {
      const canonical = fromLyricsDocumentToCanonical(doc, 'downloaded');
      const res = await lyricsExportService.exportToUserFolder(canonical);
      if (res.uri) setFeedback('Exported Canonical JSON');
    } catch (e) {
      Alert.alert('Export Error', (e as Error).message);
    }
  };

  const handleOpenInEditor = async (doc: Parameters<typeof lyricsDownloadService.downloadProviderDocument>[0]) => {
    const res = await lyricsDownloadService.downloadProviderDocument(doc);
    navigation.navigate('LyricsSyncEditor', {filePath: res.filePath});
  };

  const handleDownloadPhonemeJson = async (
    doc: Parameters<typeof lyricsDownloadService.downloadProviderDocument>[0],
  ) => {
    try {
      const res = await lyricsDownloadService.downloadConvertedPhonemeJson(doc);
      setFeedback(`Phoneme JSON saved: ${res.filename}`);
      Alert.alert(
        'Phoneme JSON Downloaded',
        res.safUri
          ? `Saved ${res.filename} to Library & selected folder.`
          : `Saved offline copy ${res.filename} to Library.`,
      );
    } catch (e) {
      Alert.alert('Phoneme JSON Error', (e as Error).message);
    }
  };

  const handleDownloadDescriptor = async (descriptor: SourceRawFileDescriptor) => {
    setDownloadingSource(true);
    try {
      const uri = await lyricsExportService.exportRawContentToUserFolder(
        descriptor.suggestedFilename,
        descriptor.content,
        descriptor.mimeType,
      );
      if (uri) {
        setFeedback(`Downloaded source: ${descriptor.suggestedFilename}`);
        Alert.alert('Source Downloaded', `Saved ${descriptor.suggestedFilename}`);
      }
    } catch (e) {
      Alert.alert('Source Download Error', (e as Error).message);
    } finally {
      setDownloadingSource(false);
    }
  };

  const statusColor = (status: ProviderSearchCardState['status']) => {
    switch (status) {
      case 'found':
        return theme.success;
      case 'searching':
        return theme.accent;
      case 'auth_required':
      case 'network_error':
        return theme.warning;
      default:
        return theme.textMuted;
    }
  };

  return (
    <ScrollView
      style={[styles.container, {backgroundColor: theme.background}]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: Math.max(42, insets.top + 10),
          paddingBottom: Math.max(40, insets.bottom + 16),
          paddingLeft: Math.max(spacing.lg, insets.left + spacing.md),
          paddingRight: Math.max(spacing.lg, insets.right + spacing.md),
        },
      ]}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => navigation.goBack()}>
          <Text style={{color: theme.textSecondary, fontWeight: '700'}}>← Back</Text>
        </Pressable>
        <View style={styles.quickNav}>
          <Pressable onPress={() => navigation.navigate('LyricsLibrary')}>
            <Text style={{color: theme.accent, fontWeight: '700'}}>Library</Text>
          </Pressable>
          <Pressable onPress={() => navigation.navigate('CreateLyrics')}>
            <Text style={{color: theme.accent, fontWeight: '700'}}>+ Create</Text>
          </Pressable>
        </View>
      </View>

      <Text style={[styles.heading, {color: theme.textPrimary}]}>Multi-Provider Lyrics Search</Text>

      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="Song title"
        placeholderTextColor={theme.textMuted}
        style={[styles.input, {backgroundColor: theme.surface, color: theme.textPrimary, borderColor: theme.cardBorder}]}
      />
      <TextInput
        value={artist}
        onChangeText={setArtist}
        placeholder="Artist name"
        placeholderTextColor={theme.textMuted}
        style={[styles.input, {backgroundColor: theme.surface, color: theme.textPrimary, borderColor: theme.cardBorder}]}
      />
      <TextInput
        value={album}
        onChangeText={setAlbum}
        placeholder="Album (optional)"
        placeholderTextColor={theme.textMuted}
        style={[styles.input, {backgroundColor: theme.surface, color: theme.textPrimary, borderColor: theme.cardBorder}]}
      />

      <Pressable
        onPress={handleSearch}
        style={[styles.searchBtn, {backgroundColor: theme.accent, borderRadius: radii.pill}]}>
        <Text style={styles.searchText}>
          {isSearching ? 'Searching All Providers…' : 'Search All Providers'}
        </Text>
      </Pressable>

      {feedback ? <Text style={{color: theme.success, fontWeight: '700'}}>{feedback}</Text> : null}

      {cards.map(card => (
        <View
          key={card.providerId}
          style={[styles.providerCard, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
          <View style={styles.providerHeader}>
            <Text style={[styles.providerName, {color: theme.textPrimary}]}>{card.providerName}</Text>
            <View style={styles.statusWrap}>
              {card.status === 'searching' && <ActivityIndicator size="small" color={theme.accent} />}
              <Text style={{color: statusColor(card.status), fontSize: 12, fontWeight: '800'}}>
                {card.statusMessage}
              </Text>
            </View>
          </View>

          {card.items.map(item => (
            <View
              key={item.document.id}
              style={[styles.itemBox, {backgroundColor: theme.surfaceElevated, borderColor: theme.cardBorder}]}>
              <Text style={[styles.resultTitle, {color: theme.textPrimary}]} numberOfLines={1}>
                {item.document.title}
              </Text>
              <Text style={[styles.resultSub, {color: theme.textSecondary}]} numberOfLines={1}>
                {item.document.artist}
                {item.document.album ? ` · ${item.document.album}` : ''}
              </Text>
              <Text style={{color: theme.accent, fontSize: 12, fontWeight: '700'}}>
                Sync: {item.document.syncLevel.toUpperCase()} · Match {Math.round(item.confidence * 100)}% ·{' '}
                {item.document.lines.length} lines
              </Text>

              <View style={styles.actionsRow}>
                <Pressable
                  onPress={() => {
                    setDocument(item.document);
                    navigation.navigate('FullScreenLyrics');
                  }}
                  style={[styles.actionBtn, {backgroundColor: theme.accent}]}>
                  <Text style={styles.actionBtnTextLight}>Use Now</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleDownload(item.document)}
                  style={[styles.actionBtn, {backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.cardBorder}]}>
                  <Text style={{color: theme.textPrimary, fontSize: 12, fontWeight: '700'}}>Download</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleOpenInEditor(item.document)}
                  style={[styles.actionBtn, {backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.cardBorder}]}>
                  <Text style={{color: theme.accent, fontSize: 12, fontWeight: '700'}}>Edit Sync</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleExport(item.document)}
                  style={[styles.actionBtn, {backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.cardBorder}]}>
                  <Text style={{color: theme.textSecondary, fontSize: 12, fontWeight: '700'}}>Export</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleDownloadPhonemeJson(item.document)}
                  style={[styles.actionBtn, {backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.accent}]}>
                  <Text style={{color: theme.accent, fontSize: 12, fontWeight: '800'}}>Phoneme JSON</Text>
                </Pressable>
                <Pressable
                  onPress={() => setSourcePreviewDesc(extractSourceRawFile(item.document))}
                  style={[styles.actionBtn, {backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.cardBorder}]}>
                  <Text style={{color: theme.textPrimary, fontSize: 12, fontWeight: '700'}}>Source Code</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      ))}

      <SourceCodePreviewModal
        visible={Boolean(sourcePreviewDesc)}
        onClose={() => setSourcePreviewDesc(null)}
        descriptor={sourcePreviewDesc}
        onDownload={() => {
          if (sourcePreviewDesc) handleDownloadDescriptor(sourcePreviewDesc);
        }}
        downloading={downloadingSource}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: spacing.lg, paddingTop: 42, gap: 12, paddingBottom: 40},
  headerRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  quickNav: {flexDirection: 'row', gap: 16},
  heading: {fontSize: 24, fontWeight: '900'},
  input: {borderWidth: 1, borderRadius: radii.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15},
  searchBtn: {paddingVertical: 14, alignItems: 'center'},
  searchText: {color: '#FFFFFF', fontSize: 15, fontWeight: '800'},
  providerCard: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 10},
  providerHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  providerName: {fontSize: 15, fontWeight: '800'},
  statusWrap: {flexDirection: 'row', alignItems: 'center', gap: 6},
  itemBox: {borderWidth: 1, borderRadius: radii.sm, padding: 12, gap: 4},
  resultTitle: {fontSize: 16, fontWeight: '800'},
  resultSub: {fontSize: 13},
  actionsRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8},
  actionBtn: {paddingHorizontal: 12, paddingVertical: 7, borderRadius: radii.pill},
  actionBtnTextLight: {color: '#FFFFFF', fontSize: 12, fontWeight: '800'},
});
