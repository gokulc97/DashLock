import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View} from 'react-native';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useWeatherStore} from '@/app/store/useWeatherStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {permissionService} from '@/services/permissions/permissionService';

export const WeatherSettingsScreen: React.FC = () => {
  const theme = useTheme();
  const weatherCity = useSettingsStore(s => s.weatherCity);
  const weatherUnit = useSettingsStore(s => s.weatherUnit);
  const weatherUseGps = useSettingsStore(s => s.weatherUseGps);
  const updateSettings = useSettingsStore(s => s.updateSettings);
  const fetchWeatherByCity = useWeatherStore(s => s.fetchWeatherByCity);
  const data = useWeatherStore(s => s.data);

  const [cityInput, setCityInput] = useState(weatherCity);

  const handleApplyCity = async () => {
    const clean = cityInput.trim();
    if (!clean) return;
    updateSettings({weatherCity: clean});
    await fetchWeatherByCity(clean);
  };

  return (
    <ScrollView
      style={[styles.container, {backgroundColor: theme.background}]}
      contentContainerStyle={styles.content}>
      <Text style={[styles.heading, {color: theme.textPrimary}]}>Weather Settings</Text>

      <TextInput
        value={cityInput}
        onChangeText={setCityInput}
        placeholder="City name (e.g. Tokyo, London)"
        placeholderTextColor={theme.textMuted}
        style={[styles.input, {backgroundColor: theme.surface, color: theme.textPrimary, borderColor: theme.cardBorder}]}
      />

      <Pressable
        onPress={handleApplyCity}
        style={[styles.btn, {backgroundColor: theme.accent, borderRadius: radii.pill}]}>
        <Text style={{color: '#FFFFFF', fontWeight: '800'}}>Update Weather Location</Text>
      </Pressable>

      <View style={[styles.card, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
        <View style={styles.row}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>Use Fahrenheit (°F)</Text>
          <Switch
            value={weatherUnit === 'F'}
            onValueChange={v => updateSettings({weatherUnit: v ? 'F' : 'C'})}
          />
        </View>
        <View style={styles.row}>
          <Text style={{color: theme.textPrimary, fontWeight: '700'}}>Allow GPS Location</Text>
          <Switch
            value={weatherUseGps}
            onValueChange={async v => {
              if (v) await permissionService.requestLocationPermission();
              updateSettings({weatherUseGps: v});
            }}
          />
        </View>
      </View>

      {data && (
        <Text style={{color: theme.textSecondary, fontSize: 13}}>
          Current: {data.city} · {data.temperatureC}°C · {data.condition}
        </Text>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: spacing.lg, paddingTop: 42, gap: 14},
  heading: {fontSize: 24, fontWeight: '900'},
  input: {borderWidth: 1, borderRadius: radii.md, paddingHorizontal: 14, paddingVertical: 12},
  btn: {paddingVertical: 14, alignItems: 'center'},
  card: {borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 14},
  row: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
});
