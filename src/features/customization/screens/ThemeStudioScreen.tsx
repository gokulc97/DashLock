import React from 'react';
import {Pressable, ScrollView, StyleSheet, Switch, Text, View} from 'react-native';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {ThemeMode} from '@/core/types';

const ACCENTS = ['#FF5E7E', '#5EEAD4', '#38BDF8', '#F59E0B', '#A78BFA', '#22C55E'];
const THEMES: Array<{id: ThemeMode; label: string}> = [
  {id: 'amoled', label: 'AMOLED Black'},
  {id: 'dark', label: 'Dark'},
  {id: 'light', label: 'Light'},
];

export const ThemeStudioScreen: React.FC = () => {
  const theme = useTheme();
  const themeMode = useSettingsStore(s => s.themeMode);
  const accentColor = useSettingsStore(s => s.accentColor);
  const lyricsStyle = useSettingsStore(s => s.lyricsStyle);
  const updateSettings = useSettingsStore(s => s.updateSettings);
  const updateLyricsStyle = useSettingsStore(s => s.updateLyricsStyle);

  return (
    <ScrollView
      style={[styles.container, {backgroundColor: theme.background}]}
      contentContainerStyle={styles.content}>
      <Text style={[styles.heading, {color: theme.textPrimary}]}>Theme & Lyrics Studio</Text>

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

      <Text style={[styles.section, {color: theme.textMuted}]}>LYRICS TYPOGRAPHY</Text>
      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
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
  swatch: {width: 40, height: 40, borderRadius: 20},
  card: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 14},
  switchRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  stepBtn: {paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8},
});
