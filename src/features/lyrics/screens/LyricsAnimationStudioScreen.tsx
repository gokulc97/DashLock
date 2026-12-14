import React from 'react';
import {Pressable, ScrollView, StyleSheet, Switch, Text, View} from 'react-native';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {LyricsPresentationStyle} from '@/core/types';

const MODES: Array<{id: LyricsPresentationStyle; label: string; desc: string}> = [
  {id: 'classic_karaoke', label: 'Mode A · Premium Karaoke', desc: 'Progressive syllable highlight + active glow'},
  {id: 'apple_music', label: 'Mode B · Apple Music Inspired', desc: 'Large centered lyrics + soft scrolling + glow'},
  {id: 'minimal_centered', label: 'Mode C · Minimal Lyrics', desc: 'Clean typography + AMOLED black'},
  {id: 'fullscreen_immersive', label: 'Mode D · Immersive Visual', desc: 'Ambient particles + dynamic glow + syllable sync'},
  {id: 'floating', label: 'Mode E · Word Tracking', desc: 'Current word & syllable highlighted + secondary completed'},
];

const SYLLABLE_COLORS = ['#FF5E7E', '#5EEAD4', '#38BDF8', '#F59E0B', '#A78BFA', '#FFFFFF'];
const COMPLETED_COLORS = ['#E2E8F0', '#94A3B8', '#5EEAD4', '#FDE68A'];

export const LyricsAnimationStudioScreen: React.FC = () => {
  const theme = useTheme();
  const presentation = useSettingsStore(s => s.lyricsPresentation);
  const lyricsStyle = useSettingsStore(s => s.lyricsStyle);
  const syncOffsetMs = useSettingsStore(s => s.lyricsSyncOffsetMs);
  const updateSettings = useSettingsStore(s => s.updateSettings);
  const updateLyricsStyle = useSettingsStore(s => s.updateLyricsStyle);

  return (
    <ScrollView
      style={[styles.container, {backgroundColor: theme.background}]}
      contentContainerStyle={styles.content}>
      <Text style={[styles.heading, {color: theme.textPrimary}]}>Lyrics Animation Studio</Text>

      <Text style={[styles.section, {color: theme.textMuted}]}>KARAOKE PRESENTATION MODE</Text>
      <View style={styles.list}>
        {MODES.map(m => {
          const active = presentation === m.id;
          return (
            <Pressable
              key={m.id}
              onPress={() => updateSettings({lyricsPresentation: m.id})}
              style={[
                styles.modeCard,
                {
                  backgroundColor: active ? theme.surfaceElevated : theme.surface,
                  borderColor: active ? theme.accent : theme.cardBorder,
                },
              ]}>
              <Text style={{color: active ? theme.accent : theme.textPrimary, fontWeight: '800', fontSize: 15}}>
                {m.label}
              </Text>
              <Text style={{color: theme.textSecondary, fontSize: 12}}>{m.desc}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.section, {color: theme.textMuted}]}>ACTIVE SYLLABLE COLOR</Text>
      <View style={styles.row}>
        {SYLLABLE_COLORS.map(c => (
          <Pressable
            key={c}
            onPress={() => updateLyricsStyle({activeSyllableColor: c})}
            style={[
              styles.swatch,
              {
                backgroundColor: c,
                borderWidth: lyricsStyle.activeSyllableColor === c ? 3 : 1,
                borderColor: '#FFFFFF',
              },
            ]}
          />
        ))}
      </View>

      <Text style={[styles.section, {color: theme.textMuted}]}>COMPLETED SYLLABLE COLOR</Text>
      <View style={styles.row}>
        {COMPLETED_COLORS.map(c => (
          <Pressable
            key={c}
            onPress={() => updateLyricsStyle({completedSyllableColor: c})}
            style={[
              styles.swatch,
              {
                backgroundColor: c,
                borderWidth: lyricsStyle.completedSyllableColor === c ? 3 : 1,
                borderColor: theme.accent,
              },
            ]}
          />
        ))}
      </View>

      <Text style={[styles.section, {color: theme.textMuted}]}>TIMING & TYPOGRAPHY</Text>
      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <View style={styles.switchRow}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>
            Transition Speed: {lyricsStyle.scrollSpeedMs}ms
          </Text>
          <View style={styles.row}>
            <Pressable
              onPress={() => updateLyricsStyle({scrollSpeedMs: Math.max(120, lyricsStyle.scrollSpeedMs - 60)})}
              style={[styles.stepBtn, {backgroundColor: theme.surfaceElevated}]}>
              <Text style={{color: theme.textPrimary, fontWeight: '800'}}>-</Text>
            </Pressable>
            <Pressable
              onPress={() => updateLyricsStyle({scrollSpeedMs: Math.min(800, lyricsStyle.scrollSpeedMs + 60)})}
              style={[styles.stepBtn, {backgroundColor: theme.surfaceElevated}]}>
              <Text style={{color: theme.textPrimary, fontWeight: '800'}}>+</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.switchRow}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>
            Sync Offset: {syncOffsetMs >= 0 ? `+${syncOffsetMs}` : syncOffsetMs}ms
          </Text>
          <View style={styles.row}>
            <Pressable
              onPress={() => updateSettings({lyricsSyncOffsetMs: syncOffsetMs - 150})}
              style={[styles.stepBtn, {backgroundColor: theme.surfaceElevated}]}>
              <Text style={{color: theme.textPrimary, fontWeight: '800'}}>-150</Text>
            </Pressable>
            <Pressable
              onPress={() => updateSettings({lyricsSyncOffsetMs: syncOffsetMs + 150})}
              style={[styles.stepBtn, {backgroundColor: theme.surfaceElevated}]}>
              <Text style={{color: theme.textPrimary, fontWeight: '800'}}>+150</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.switchRow}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>Show Translation</Text>
          <Switch
            value={lyricsStyle.showTranslation}
            onValueChange={v => updateLyricsStyle({showTranslation: v})}
          />
        </View>

        <View style={styles.switchRow}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>Show Romanized</Text>
          <Switch
            value={lyricsStyle.showRomanized}
            onValueChange={v => updateLyricsStyle({showRomanized: v})}
          />
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: spacing.lg, paddingTop: 42, gap: 14},
  heading: {fontSize: 24, fontWeight: '900'},
  section: {fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginTop: 6},
  list: {gap: 10},
  modeCard: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 4},
  row: {flexDirection: 'row', gap: 10, flexWrap: 'wrap'},
  swatch: {width: 36, height: 36, borderRadius: 18},
  card: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 14},
  switchRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  stepBtn: {paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8},
});
