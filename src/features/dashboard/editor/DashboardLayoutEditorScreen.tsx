import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {ClockFaceStyle, DashboardLayoutMode} from '@/core/types';

const LAYOUTS: Array<{id: DashboardLayoutMode; label: string}> = [
  {id: 'music_clock', label: 'Music + Clock'},
  {id: 'fullscreen_lyrics', label: 'Full-Screen Lyrics'},
  {id: 'clock_weather', label: 'Clock + Weather'},
  {id: 'three_column', label: 'Three-Column'},
  {id: 'custom', label: 'Custom Grid'},
];

const CLOCKS: Array<{id: ClockFaceStyle; label: string}> = [
  {id: 'minimal', label: 'Minimal'},
  {id: 'digital', label: 'Digital'},
  {id: 'flip', label: 'Flip'},
  {id: 'analog', label: 'Analog'},
];

export const DashboardLayoutEditorScreen: React.FC = () => {
  const theme = useTheme();
  const layoutMode = useSettingsStore(s => s.layoutMode);
  const clockStyle = useSettingsStore(s => s.clockStyle);
  const updateSettings = useSettingsStore(s => s.updateSettings);
  const saveCurrentAsProfile = useSettingsStore(s => s.saveCurrentAsProfile);

  const [profileName, setProfileName] = useState('');

  return (
    <ScrollView
      style={[styles.container, {backgroundColor: theme.background}]}
      contentContainerStyle={styles.content}>
      <Text style={[styles.heading, {color: theme.textPrimary}]}>Dashboard Layout Editor</Text>

      <Text style={[styles.section, {color: theme.textMuted}]}>LAYOUT MODE</Text>
      <View style={styles.wrap}>
        {LAYOUTS.map(l => {
          const active = l.id === layoutMode;
          return (
            <Pressable
              key={l.id}
              onPress={() => updateSettings({layoutMode: l.id})}
              style={[
                styles.chip,
                {backgroundColor: active ? theme.accent : theme.surface, borderColor: theme.cardBorder},
              ]}>
              <Text style={{color: active ? '#FFFFFF' : theme.textPrimary, fontWeight: '700'}}>
                {l.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.section, {color: theme.textMuted}]}>CLOCK FACE</Text>
      <View style={styles.wrap}>
        {CLOCKS.map(c => {
          const active = c.id === clockStyle;
          return (
            <Pressable
              key={c.id}
              onPress={() => updateSettings({clockStyle: c.id})}
              style={[
                styles.chip,
                {backgroundColor: active ? theme.accent : theme.surface, borderColor: theme.cardBorder},
              ]}>
              <Text style={{color: active ? '#FFFFFF' : theme.textPrimary, fontWeight: '700'}}>
                {c.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.section, {color: theme.textMuted}]}>SAVE AS PROFILE</Text>
      <TextInput
        value={profileName}
        onChangeText={setProfileName}
        placeholder="Profile name (e.g. Night Desk)"
        placeholderTextColor={theme.textMuted}
        style={[styles.input, {backgroundColor: theme.surface, color: theme.textPrimary, borderColor: theme.cardBorder}]}
      />
      <Pressable
        onPress={() => {
          if (profileName.trim()) {
            saveCurrentAsProfile(profileName);
            setProfileName('');
          }
        }}
        style={[styles.saveBtn, {backgroundColor: theme.accent, borderRadius: radii.pill}]}>
        <Text style={{color: '#FFFFFF', fontWeight: '800'}}>Save Profile</Text>
      </Pressable>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: spacing.lg, paddingTop: 42, gap: 14},
  heading: {fontSize: 24, fontWeight: '900'},
  section: {fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginTop: 8},
  wrap: {flexDirection: 'row', flexWrap: 'wrap', gap: 10},
  chip: {borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 10},
  input: {borderWidth: 1, borderRadius: radii.md, paddingHorizontal: 14, paddingVertical: 12},
  saveBtn: {paddingVertical: 14, alignItems: 'center'},
});
