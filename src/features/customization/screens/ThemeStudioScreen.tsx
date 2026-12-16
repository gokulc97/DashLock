import React from 'react';
import {Pressable, ScrollView, StyleSheet, Switch, Text, View} from 'react-native';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {ThemeMode, VisualEffectType} from '@/core/types';
import {LYRICS_FONT_OPTIONS} from '@/features/lyrics/synchronization/lyricsFontResolver';

const ACCENTS = ['#FF5E7E', '#5EEAD4', '#38BDF8', '#F59E0B', '#A78BFA', '#22C55E'];
const THEMES: Array<{id: ThemeMode; label: string}> = [
  {id: 'amoled', label: 'AMOLED Black'},
  {id: 'dark', label: 'Dark'},
  {id: 'light', label: 'Light'},
];

const EFFECTS: Array<{id: VisualEffectType; label: string}> = [
  {id: 'aurora', label: 'Aurora'},
  {id: 'floating_particles', label: 'Floating Particles'},
  {id: 'gradient_waves', label: 'Gradient Waves'},
  {id: 'gradient_blobs', label: 'Gradient Blobs'},
  {id: 'music_reactive_glow', label: 'Reactive Glow'},
  {id: 'soft_pulses', label: 'Soft Pulses'},
  {id: 'dynamic_album_bg', label: 'Album Color BG'},
  {id: 'dust_particles', label: 'Dust Particles'},
  {id: 'minimal_ambient', label: 'Minimal Ambient'},
  {id: 'none', label: 'None'},
];

export const ThemeStudioScreen: React.FC = () => {
  const theme = useTheme();
  const themeMode = useSettingsStore(s => s.themeMode);
  const accentColor = useSettingsStore(s => s.accentColor);
  const lyricsStyle = useSettingsStore(s => s.lyricsStyle);
  const visualEffects = useSettingsStore(s => s.visualEffects);
  const updateSettings = useSettingsStore(s => s.updateSettings);
  const updateLyricsStyle = useSettingsStore(s => s.updateLyricsStyle);
  const updateVisualEffects = useSettingsStore(s => s.updateVisualEffects);

  return (
    <ScrollView
      style={[styles.container, {backgroundColor: theme.background}]}
      contentContainerStyle={styles.content}>
      <Text style={[styles.heading, {color: theme.textPrimary}]}>Appearance & Visual Effects</Text>

      <Text style={[styles.section, {color: theme.textMuted}]}>APPEARANCE MODE</Text>
      <View style={styles.row}>
        {THEMES.map(t => {
          const active = themeMode === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => updateSettings({themeMode: t.id})}
              style={[
                styles.chip,
                {backgroundColor: active ? theme.accent : theme.surface, borderColor: theme.cardBorder},
              ]}>
              <Text style={{color: active ? '#FFFFFF' : theme.textPrimary, fontWeight: '700'}}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.section, {color: theme.textMuted}]}>ACCENT COLOR</Text>
      <View style={styles.row}>
        {ACCENTS.map(color => (
          <Pressable
            key={color}
            onPress={() => {
              updateSettings({accentColor: color});
              updateLyricsStyle({activeSyllableColor: color});
            }}
            style={[
              styles.swatch,
              {
                backgroundColor: color,
                borderWidth: accentColor === color ? 3 : 0,
                borderColor: '#FFFFFF',
              },
            ]}
          />
        ))}
      </View>

      <Text style={[styles.section, {color: theme.textMuted}]}>MUSIC VISUAL EFFECTS</Text>
      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <View style={styles.switchRow}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>Enable Visual Effects</Text>
          <Switch
            value={visualEffects.enabled}
            onValueChange={v => updateVisualEffects({enabled: v})}
          />
        </View>
        <View style={styles.switchRow}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>Extract Album Artwork Colors</Text>
          <Switch
            value={visualEffects.useArtworkColors}
            onValueChange={v => updateVisualEffects({useArtworkColors: v})}
          />
        </View>
        <View style={styles.switchRow}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>AMOLED Optimization</Text>
          <Switch
            value={visualEffects.amoledOptimized}
            onValueChange={v => updateVisualEffects({amoledOptimized: v})}
          />
        </View>
        <View style={styles.switchRow}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>Performance Mode (Fewer Particles)</Text>
          <Switch
            value={visualEffects.performanceMode}
            onValueChange={v => updateVisualEffects({performanceMode: v})}
          />
        </View>
        <View style={styles.switchRow}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>
            Glow Intensity: {Math.round(visualEffects.glowIntensity * 100)}%
          </Text>
          <View style={styles.row}>
            <Pressable
              onPress={() =>
                updateVisualEffects({glowIntensity: Math.max(0.1, Number((visualEffects.glowIntensity - 0.15).toFixed(2)))})
              }
              style={[styles.stepBtn, {backgroundColor: theme.surfaceElevated}]}>
              <Text style={{color: theme.textPrimary, fontWeight: '800'}}>-</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                updateVisualEffects({glowIntensity: Math.min(1, Number((visualEffects.glowIntensity + 0.15).toFixed(2)))})
              }
              style={[styles.stepBtn, {backgroundColor: theme.surfaceElevated}]}>
              <Text style={{color: theme.textPrimary, fontWeight: '800'}}>+</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View style={styles.row}>
        {EFFECTS.map(ef => {
          const active = visualEffects.effectType === ef.id;
          return (
            <Pressable
              key={ef.id}
              onPress={() => updateVisualEffects({effectType: ef.id})}
              style={[
                styles.chip,
                {backgroundColor: active ? theme.accent : theme.surface, borderColor: theme.cardBorder},
              ]}>
              <Text style={{color: active ? '#FFFFFF' : theme.textPrimary, fontSize: 12, fontWeight: '700'}}>
                {ef.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.section, {color: theme.textMuted}]}>LYRICS TYPOGRAPHY</Text>
      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <View style={{gap: 6}}>
          <Text style={{color: theme.textPrimary, fontWeight: '800', fontSize: 12}}>
            Lyrics Font
          </Text>
          <Text style={{color: theme.textSecondary, fontSize: 11}}>
            Poppins is default; Raybees & Poppins apply globally to English lyrics only.
          </Text>
          <View style={styles.row}>
            {LYRICS_FONT_OPTIONS.map(opt => {
              const selected = (lyricsStyle.fontFamily ?? 'poppins') === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  testID={`theme-font-${opt.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Theme Lyrics Font ${opt.label}`}
                  onPress={() => updateLyricsStyle({fontFamily: opt.id})}
                  style={[
                    styles.fontChip,
                    {
                      backgroundColor: selected ? theme.accent : theme.surfaceElevated,
                      borderColor: selected ? theme.accent : theme.cardBorder,
                    },
                  ]}>
                  <Text
                    style={{
                      color: selected ? '#FFFFFF' : theme.textPrimary,
                      fontSize: 12,
                      fontWeight: opt.nativeFontName ? 'normal' : '700',
                      fontFamily: opt.nativeFontName,
                    }}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.switchRow}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>
            Font Size: {lyricsStyle.fontSize}px
          </Text>
          <View style={styles.row}>
            <Pressable
              onPress={() => updateLyricsStyle({fontSize: Math.max(18, lyricsStyle.fontSize - 2)})}
              style={[styles.stepBtn, {backgroundColor: theme.surfaceElevated}]}>
              <Text style={{color: theme.textPrimary, fontWeight: '800'}}>-</Text>
            </Pressable>
            <Pressable
              onPress={() => updateLyricsStyle({fontSize: Math.min(44, lyricsStyle.fontSize + 2)})}
              style={[styles.stepBtn, {backgroundColor: theme.surfaceElevated}]}>
              <Text style={{color: theme.textPrimary, fontWeight: '800'}}>+</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.switchRow}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>Show Translations</Text>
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
  row: {flexDirection: 'row', gap: 10, flexWrap: 'wrap'},
  chip: {borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 10},
  fontChip: {borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 8},
  swatch: {width: 40, height: 40, borderRadius: 20},
  card: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 14},
  switchRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  stepBtn: {paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8},
});
