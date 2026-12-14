import React, {useState} from 'react';
import {ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {RootStackParamList} from '@/app/navigation/types';
import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useMusicStore} from '@/app/store/useMusicStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'LyricsSearch'>;

export const LyricsSearchScreen: React.FC<Props> = ({navigation}) => {
  const theme = useTheme();
  const session = useMusicStore(s => s.session);
  const fetchForTrack = useLyricsStore(s => s.fetchForTrack);
  const document = useLyricsStore(s => s.document);
  const isLoading = useLyricsStore(s => s.isLoading);
  const error = useLyricsStore(s => s.error);

  const [title, setTitle] = useState(session?.title ?? '');
  const [artist, setArtist] = useState(session?.artist ?? '');
  const [album, setAlbum] = useState(session?.album ?? '');

  const handleSearch = async () => {
    if (!title.trim() || !artist.trim()) return;
    await fetchForTrack({
      title: title.trim(),
      artist: artist.trim(),
      album: album.trim() || undefined,
      bypassCache: true,
    });
  };

  return (
    <ScrollView
      style={[styles.container, {backgroundColor: theme.background}]}
      contentContainerStyle={styles.content}>
      <Text style={[styles.heading, {color: theme.textPrimary}]}>Lyrics Search</Text>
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
        <Text style={styles.searchText}>Search Providers</Text>
      </Pressable>

      {isLoading && <ActivityIndicator color={theme.accent} />}
      {error && <Text style={{color: theme.warning}}>{error}</Text>}

      {document && (
        <Pressable
          onPress={() => navigation.navigate('FullScreenLyrics')}
          style={[styles.resultCard, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
          <Text style={[styles.resultTitle, {color: theme.textPrimary}]}>{document.title}</Text>
          <Text style={[styles.resultSub, {color: theme.textSecondary}]}>
            {document.artist} · {document.provider.toUpperCase()} · {document.syncLevel.toUpperCase()}
          </Text>
          <Text style={[styles.openLink, {color: theme.accent}]}>Open Synchronized View →</Text>
        </Pressable>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: spacing.lg, paddingTop: 42, gap: 14},
  heading: {fontSize: 24, fontWeight: '900'},
  input: {borderWidth: 1, borderRadius: radii.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15},
  searchBtn: {paddingVertical: 14, alignItems: 'center'},
  searchText: {color: '#FFFFFF', fontSize: 15, fontWeight: '800'},
  resultCard: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 6},
  resultTitle: {fontSize: 17, fontWeight: '800'},
  resultSub: {fontSize: 13},
  openLink: {fontSize: 13, fontWeight: '700', marginTop: 4},
});
