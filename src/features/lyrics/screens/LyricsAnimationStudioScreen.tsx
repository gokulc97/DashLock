import React from 'react';
import {Pressable, ScrollView, StyleSheet, Switch, Text, View} from 'react-native';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useSafeInsets} from '@/core/hooks/useSafeInsets';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {LyricsDisplayMode} from '@/core/types';
import {SyncLevelSelector} from '../components/SyncLevelSelector';
import {
  DEFAULT_COMPLETED_COLOR_TOKEN,
  MODE_COLOR_LABELS,
  resolveLyricsColorsForMode,
} from '../synchronization/lyricsColorResolver';
import {
  LYRICS_FONT_OPTIONS,
  normalizeLyricsFontFamily,
  resolveLyricsFontFamily,
} from '../synchronization/lyricsFontResolver';
import {
  normalizeVisualEffectType,
  VISUAL_EFFECT_OPTIONS,
} from '@/features/standby/utils/lyricsEnergy';
import {
  FullScreenPresentationStyle,
  normalizeFullScreenStyle,
} from '../synchronization/lyricsModeController';

const PRESENTATION_MODES: Array<{
  id: FullScreenPresentationStyle;
  label: string;
  desc: string;
}> = [
  {
    id: 'apple_music',
    label: 'Apple Music Inspired',
    desc: 'Large centered lyrics + soft scrolling + glow',
  },
  {
    id: 'minimal_centered',
    label: 'Minimal Lyrics',
    desc: 'Clean typography + AMOLED black',
  },
  {
    id: 'fullscreen_immersive',
    label: 'Immersive Visual',
    desc: 'Ambient particles + dynamic glow + progressive highlight',
  },
  {
    id: 'active_word',
    label: 'Word Focus',
    desc: 'Active word only with syllable highlighting & smooth scale transition',
  },
  {
    id: 'chat_messages',
    label: 'Chat',
    desc: 'iMessage-style bubbles, rich track cards & ultra-smooth word pop-in reveal',
  },
];

const ACTIVE_COLOR_SWATCHES = ['#FFFFFF', '#FF5E7E', '#5EEAD4', '#38BDF8', '#F59E0B', '#A78BFA'];
const COMPLETED_COLOR_SWATCHES: Array<{id: string; label: string; previewColor: string}> = [
  {id: DEFAULT_COMPLETED_COLOR_TOKEN, label: 'Auto', previewColor: '#64748B'},
  {id: '#E2E8F0', label: 'Soft Silver', previewColor: '#E2E8F0'},
  {id: '#94A3B8', label: 'Slate', previewColor: '#94A3B8'},
  {id: '#5EEAD4', label: 'Mint', previewColor: '#5EEAD4'},
  {id: '#FDE68A', label: 'Amber', previewColor: '#FDE68A'},
  {id: '#FF5E7E', label: 'Rose', previewColor: '#FF5E7E'},
];

export const LyricsAnimationStudioScreen: React.FC = () => {
  const theme = useTheme();
  const insets = useSafeInsets();
  const presentation = useSettingsStore(s => s.lyricsPresentation);
  const displayMode = useSettingsStore(s => s.lyricsDisplayMode);
  const lyricsStyle = useSettingsStore(s => s.lyricsStyle);
  const visualEffects = useSettingsStore(s => s.visualEffects);
  const syncOffsetMs = useSettingsStore(s => s.lyricsSyncOffsetMs);
  const updateSettings = useSettingsStore(s => s.updateSettings);
  const updateLyricsStyle = useSettingsStore(s => s.updateLyricsStyle);
  const updateVisualEffects = useSettingsStore(s => s.updateVisualEffects);
  const regenerateRandomBackground = useSettingsStore(s => s.regenerateRandomBackground);

  const effectivePresentation = normalizeFullScreenStyle(presentation);
  const activeEffectType = normalizeVisualEffectType(visualEffects.effectType);
  const activeFontId = normalizeLyricsFontFamily(lyricsStyle.fontFamily);
  const activeFontOption =
    LYRICS_FONT_OPTIONS.find(o => o.id === activeFontId) ?? LYRICS_FONT_OPTIONS[0]!;
  const previewFont = resolveLyricsFontFamily(
    activeFontId,
    'Under the moonlight',
    'en',
  );
  const labels = MODE_COLOR_LABELS[displayMode];
  const resolvedColors = resolveLyricsColorsForMode(
    lyricsStyle,
    displayMode,
    theme.mode === 'light',
    true,
  );

  const updateCurrentModeColor = (patch: {activeColor?: string; completedColor?: string}) => {
    const prevAll = lyricsStyle.modeColors ?? {};
    const prevMode = prevAll[displayMode] ?? {};
    updateLyricsStyle({
      modeColors: {
        ...prevAll,
        [displayMode]: {
          ...prevMode,
          ...patch,
        },
      },
    });
  };

  const resetCurrentModeColors = () => {
    const prevAll = {...(lyricsStyle.modeColors ?? {})};
    delete prevAll[displayMode];
    updateLyricsStyle({modeColors: prevAll});
  };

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
      <Text style={[styles.heading, {color: theme.textPrimary}]}>Lyrics Animation Studio</Text>

      <Text style={[styles.section, {color: theme.textMuted}]}>PRESENTATION MODE</Text>
      <View style={styles.list}>
        {PRESENTATION_MODES.map((m: {id: FullScreenPresentationStyle; label: string; desc: string}) => {
          const active = effectivePresentation === m.id;
          return (
            <Pressable
              key={m.id}
              testID={`studio-mode-${m.id}`}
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

      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <View style={styles.modeColorHeader}>
          <View style={styles.modePickerLeft}>
            <Text style={[styles.sectionInline, {color: theme.textMuted}]}>
              COLORS FOR MODE:
            </Text>
            <SyncLevelSelector mode={displayMode as LyricsDisplayMode} />
          </View>
          <Pressable onPress={resetCurrentModeColors}>
            <Text style={{color: theme.accent, fontSize: 11, fontWeight: '800'}}>Reset</Text>
          </Pressable>
        </View>

        <View style={styles.swatchSection}>
          <Text style={[styles.swatchLabel, {color: theme.textPrimary}]}>{labels.activeHeading}</Text>
          <Text style={{color: theme.textSecondary, fontSize: 11}}>{labels.activeHint}</Text>
          <View style={styles.row}>
            {ACTIVE_COLOR_SWATCHES.map(c => {
              const selected =
                resolvedColors.selectedActiveSwatch.toUpperCase() === c.toUpperCase();
              return (
                <Pressable
                  key={c}
                  accessibilityRole="button"
                  accessibilityLabel={`${labels.activeHeading} ${c}`}
                  onPress={() => updateCurrentModeColor({activeColor: c})}
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: c,
                      borderWidth: selected ? 3 : 1,
                      borderColor: selected ? theme.accent : theme.cardBorder,
                    },
                  ]}
                />
              );
            })}
          </View>
        </View>

        <View style={styles.swatchSection}>
          <Text style={[styles.swatchLabel, {color: theme.textPrimary}]}>{labels.completedHeading}</Text>
          <Text style={{color: theme.textSecondary, fontSize: 11}}>{labels.completedHint}</Text>
          <View style={styles.row}>
            {COMPLETED_COLOR_SWATCHES.map(item => {
              const selected =
                resolvedColors.selectedCompletedSwatch.toLowerCase() === item.id.toLowerCase();
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${labels.completedHeading} ${item.label}`}
                  onPress={() => updateCurrentModeColor({completedColor: item.id})}
                  style={[
                    styles.swatch,
                    styles.completedSwatch,
                    {
                      backgroundColor: item.previewColor,
                      borderWidth: selected ? 3 : 1,
                      borderColor: selected ? theme.accent : theme.cardBorder,
                    },
                  ]}>
                  {item.id === DEFAULT_COMPLETED_COLOR_TOKEN ? (
                    <Text style={{color: '#FFFFFF', fontSize: 9, fontWeight: '800'}}>Auto</Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      <Text style={[styles.section, {color: theme.textMuted}]}>TIMING & TYPOGRAPHY</Text>
      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <View style={styles.swatchSection}>
          <View style={styles.modeColorHeader}>
            <Text style={[styles.swatchLabel, {color: theme.textPrimary}]}>LYRICS FONT</Text>
            <Text style={{color: theme.accent, fontSize: 11, fontWeight: '800'}}>
              Active: {activeFontOption.shortLabel}
            </Text>
          </View>
          <Text style={{color: theme.textSecondary, fontSize: 11}}>
            Poppins is default; Poppins and Raybees apply globally to English lyrics only.
          </Text>
          <View style={styles.row}>
            {LYRICS_FONT_OPTIONS.map(opt => {
              const selected = activeFontId === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  testID={`studio-font-${opt.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Lyrics Font ${opt.label}`}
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
              testID="studio-font-sample-text"
              style={{
                color: '#FFFFFF',
                fontSize: 17,
                fontFamily: previewFont,
                fontWeight: previewFont === 'Poppins-Bold' || previewFont === 'Raybees-Regular' ? 'normal' : '800',
                textAlign: 'center',
              }}>
              Under the moonlight
            </Text>
          </View>
        </View>

        <View style={styles.swatchSection}>
          <Text style={[styles.swatchLabel, {color: theme.textPrimary}]}>
            BACKGROUND VISUAL
          </Text>
          <Text style={{color: theme.textSecondary, fontSize: 11}}>
            Applies a static cinematic treatment behind Full Lyrics and the Dashboard Lyrics Card.
          </Text>
          <View style={styles.row}>
            {VISUAL_EFFECT_OPTIONS.map(ef => {
              const selected = activeEffectType === ef.id;
              return (
                <Pressable
                  key={ef.id}
                  testID={`studio-effect-${ef.id}`}
                  onPress={() =>
                    ef.id === 'random'
                      ? regenerateRandomBackground()
                      : updateVisualEffects({effectType: ef.id})
                  }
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
                      fontSize: 11,
                      fontWeight: '800',
                    }}>
                    {ef.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {activeEffectType === 'random' ? (
            <Pressable
              testID="studio-regenerate-random-background"
              accessibilityRole="button"
              onPress={regenerateRandomBackground}
              style={[styles.fontChip, {alignSelf: 'flex-start', backgroundColor: theme.surfaceElevated, borderColor: theme.cardBorder}]}>
              <Text style={{color: theme.textPrimary, fontSize: 11, fontWeight: '800'}}>
                Generate another palette
              </Text>
            </Pressable>
          ) : null}
        </View>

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
  sectionInline: {fontSize: 11, fontWeight: '800', letterSpacing: 1.1},
  list: {gap: 10},
  modeCard: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 4},
  modeColorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modePickerLeft: {flexDirection: 'row', alignItems: 'center', gap: 8},
  swatchSection: {gap: 6},
  swatchLabel: {fontSize: 12, fontWeight: '800', letterSpacing: 0.6},
  row: {flexDirection: 'row', gap: 10, flexWrap: 'wrap'},
  swatch: {width: 36, height: 36, borderRadius: 18},
  completedSwatch: {alignItems: 'center', justifyContent: 'center'},
  fontChip: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  fontSampleBox: {
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  card: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 14},
  switchRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  stepBtn: {paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8},
});
