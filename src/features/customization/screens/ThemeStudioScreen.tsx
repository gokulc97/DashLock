import React from 'react';
import {Pressable, ScrollView, StyleSheet, Switch, Text, View} from 'react-native';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useSafeInsets} from '@/core/hooks/useSafeInsets';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {ThemeMode} from '@/core/types';
import {
  LYRICS_FONT_OPTIONS,
  normalizeLyricsFontFamily,
  resolveLyricsFontFamily,
} from '@/features/lyrics/synchronization/lyricsFontResolver';
import {MusicVisualEffectsLayer} from '@/features/standby/components/MusicVisualEffectsLayer';
import {
  normalizeVisualEffectType,
  VISUAL_EFFECT_OPTIONS,
} from '@/features/standby/utils/lyricsEnergy';

const ACCENTS = ['#FF5E7E', '#5EEAD4', '#38BDF8', '#F59E0B', '#A78BFA', '#22C55E'];
const THEMES: Array<{id: ThemeMode; label: string}> = [
  {id: 'amoled', label: 'AMOLED Black'},
  {id: 'dark', label: 'Dark'},
  {id: 'light', label: 'Light'},
];

export const ThemeStudioScreen: React.FC = () => {
  const theme = useTheme();
  const insets = useSafeInsets();
  const themeMode = useSettingsStore(s => s.themeMode);
  const accentColor = useSettingsStore(s => s.accentColor);
  const lyricsStyle = useSettingsStore(s => s.lyricsStyle);
  const visualEffects = useSettingsStore(s => s.visualEffects);
  const updateSettings = useSettingsStore(s => s.updateSettings);
  const updateLyricsStyle = useSettingsStore(s => s.updateLyricsStyle);
  const updateVisualEffects = useSettingsStore(s => s.updateVisualEffects);

  const activeEffectType = normalizeVisualEffectType(visualEffects.effectType);
  const activeOption =
    VISUAL_EFFECT_OPTIONS.find(o => o.id === activeEffectType) ?? VISUAL_EFFECT_OPTIONS[0]!;
  const activeFontId = normalizeLyricsFontFamily(lyricsStyle.fontFamily);
  const activeFontOption =
    LYRICS_FONT_OPTIONS.find(o => o.id === activeFontId) ?? LYRICS_FONT_OPTIONS[0]!;
  const previewFont = resolveLyricsFontFamily(
    activeFontId,
    'Under the moonlight',
    'en',
  );

  return (
    <ScrollView
      style={[styles.container, {backgroundColor: theme.background}]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: Math.max(42, insets.top + 12),
          paddingBottom: Math.max(spacing.lg, insets.bottom + 20),
          paddingLeft: Math.max(spacing.lg, insets.left + spacing.md),
          paddingRight: Math.max(spacing.lg, insets.right + spacing.md),
        },
      ]}>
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

      <Text style={[styles.section, {color: theme.textMuted}]}>MUSIC VISUAL EFFECTS (70% BLACK · 30% COLOR)</Text>
      <View
        style={[
          styles.effectPreviewCard,
          {
            backgroundColor: activeEffectType === 'none' ? theme.surface : '#000000',
            borderColor: theme.cardBorder,
          },
        ]}>
        <MusicVisualEffectsLayer
          variant="card"
          previewEffectType={activeEffectType}
          forceEnable={visualEffects.enabled && activeEffectType !== 'none'}
        />
        <View style={styles.effectPreviewOverlay}>
          <Text style={{color: theme.accent, fontSize: 10, fontWeight: '900', letterSpacing: 1.1}}>
            LIVE PREVIEW · {activeOption.badge}
          </Text>
          <Text
            style={{
              color: '#FFFFFF',
              fontSize: 18,
              fontFamily: previewFont,
              fontWeight: previewFont === 'Poppins-Bold' || previewFont === 'Raybees-Regular' ? 'normal' : '800',
              textAlign: 'center',
            }}>
            Under the moonlight
          </Text>
          <Text style={{color: 'rgba(255,255,255,0.62)', fontSize: 11, textAlign: 'center'}}>
            {activeOption.desc}
          </Text>
        </View>
      </View>

      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <View style={styles.switchRow}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>Enable Visual Effects</Text>
          <Switch
            value={visualEffects.enabled}
            onValueChange={v => updateVisualEffects({enabled: v})}
          />
        </View>
        <View style={styles.switchRow}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>Dashboard Lyrics Card Effect</Text>
          <Switch
            value={visualEffects.showOnLyricsCard !== false}
            onValueChange={v => updateVisualEffects({showOnLyricsCard: v})}
          />
        </View>
        <View style={styles.switchRow}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>React to Fast Lyrics Speed</Text>
          <Switch
            value={visualEffects.reactToLyricsSpeed !== false}
            onValueChange={v => updateVisualEffects({reactToLyricsSpeed: v})}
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
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>Performance Mode (Reduced Layers)</Text>
          <Switch
            value={visualEffects.performanceMode}
            onValueChange={v => updateVisualEffects({performanceMode: v})}
          />
        </View>
        <View style={styles.switchRow}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>
            Color Mix Intensity: {Math.round(visualEffects.colorIntensity * 100)}%
          </Text>
          <View style={styles.row}>
            <Pressable
              onPress={() =>
                updateVisualEffects({colorIntensity: Math.max(0.2, Number((visualEffects.colorIntensity - 0.15).toFixed(2)))})
              }
              style={[styles.stepBtn, {backgroundColor: theme.surfaceElevated}]}>
              <Text style={{color: theme.textPrimary, fontWeight: '800'}}>-</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                updateVisualEffects({colorIntensity: Math.min(1, Number((visualEffects.colorIntensity + 0.15).toFixed(2)))})
              }
              style={[styles.stepBtn, {backgroundColor: theme.surfaceElevated}]}>
              <Text style={{color: theme.textPrimary, fontWeight: '800'}}>+</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View style={styles.row}>
        {VISUAL_EFFECT_OPTIONS.map(ef => {
          const active = activeEffectType === ef.id;
          return (
            <Pressable
              key={ef.id}
              testID={`theme-effect-${ef.id}`}
              accessibilityRole="button"
              accessibilityLabel={`Visual Effect ${ef.label}`}
              onPress={() => updateVisualEffects({effectType: ef.id, enabled: ef.id !== 'none'})}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? theme.accent : theme.surface,
                  borderColor: active ? theme.accent : theme.cardBorder,
                },
              ]}>
              <Text style={{color: active ? '#FFFFFF' : theme.textPrimary, fontSize: 12, fontWeight: '800'}}>
                {ef.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.section, {color: theme.textMuted}]}>LYRICS TYPOGRAPHY</Text>
      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <View style={{gap: 8}}>
          <View style={styles.fontHeaderRow}>
            <Text style={{color: theme.textPrimary, fontWeight: '800', fontSize: 12}}>
              Lyrics Font
            </Text>
            <Text style={{color: theme.accent, fontWeight: '800', fontSize: 11}}>
              Active: {activeFontOption.shortLabel}
            </Text>
          </View>
          <Text style={{color: theme.textSecondary, fontSize: 11}}>
            Poppins is default; Raybees & Poppins apply globally to English lyrics only.
          </Text>
          <View style={styles.row}>
            {LYRICS_FONT_OPTIONS.map(opt => {
              const selected = activeFontId === opt.id;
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
          <View style={[styles.fontSampleBox, {backgroundColor: '#000000', borderColor: theme.cardBorder}]}>
            <Text
              testID="theme-font-sample-text"
              style={{
                color: '#FFFFFF',
                fontSize: 17,
                fontFamily: previewFont,
                fontWeight: previewFont === 'Poppins-Bold' || previewFont === 'Raybees-Regular' ? 'normal' : '800',
                textAlign: 'center',
              }}>
              Under the moonlight
            </Text>
            <Text style={{color: 'rgba(255,255,255,0.55)', fontSize: 11, textAlign: 'center'}}>
              Non-English: தமிழ் காதல் (System font)
            </Text>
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
  fontHeaderRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  fontSampleBox: {
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 2,
  },
  effectPreviewCard: {
    height: 116,
    borderWidth: 1,
    borderRadius: radii.md,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  effectPreviewOverlay: {
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    gap: 4,
  },
  swatch: {width: 40, height: 40, borderRadius: 20},
  card: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 14},
  switchRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  stepBtn: {paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8},
});
