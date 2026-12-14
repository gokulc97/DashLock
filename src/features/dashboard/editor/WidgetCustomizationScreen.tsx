import React from 'react';
import {Pressable, ScrollView, StyleSheet, Switch, Text, View} from 'react-native';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {WidgetType} from '@/core/types';

const ALL_WIDGETS: Array<{type: WidgetType; label: string}> = [
  {type: 'music', label: 'Music Player'},
  {type: 'lyrics', label: 'Synchronized Lyrics'},
  {type: 'clock', label: 'Clock'},
  {type: 'weather', label: 'Weather'},
  {type: 'system', label: 'System & Battery'},
  {type: 'calendar', label: 'Calendar'},
];

export const WidgetCustomizationScreen: React.FC = () => {
  const theme = useTheme();
  const profiles = useSettingsStore(s => s.profiles);
  const activeProfileId = useSettingsStore(s => s.activeProfileId);
  const updateActiveWidgets = useSettingsStore(s => s.updateActiveWidgets);

  const activeProfile = profiles.find(p => p.id === activeProfileId) ?? profiles[0]!;

  const toggleWidget = (type: WidgetType) => {
    const exists = activeProfile.widgets.find(w => w.type === type);
    if (exists) {
      updateActiveWidgets(
        activeProfile.widgets.map(w => (w.type === type ? {...w, visible: !w.visible} : w)),
      );
    } else {
      updateActiveWidgets([
        ...activeProfile.widgets,
        {
          id: `w_${type}_${Date.now()}`,
          type,
          visible: true,
          column: activeProfile.widgets.length % 2,
          order: activeProfile.widgets.length,
          widthSpan: 1,
          heightSpan: 1,
        },
      ]);
    }
  };

  const cycleColumn = (type: WidgetType) => {
    updateActiveWidgets(
      activeProfile.widgets.map(w =>
        w.type === type ? {...w, column: (w.column + 1) % 3} : w,
      ),
    );
  };

  return (
    <ScrollView
      style={[styles.container, {backgroundColor: theme.background}]}
      contentContainerStyle={styles.content}>
      <Text style={[styles.heading, {color: theme.textPrimary}]}>Widget Customization</Text>
      <Text style={[styles.sub, {color: theme.textSecondary}]}>
        Profile: {activeProfile.name}
      </Text>

      {ALL_WIDGETS.map(item => {
        const cfg = activeProfile.widgets.find(w => w.type === item.type);
        const visible = Boolean(cfg?.visible);
        return (
          <View
            key={item.type}
            style={[styles.row, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
            <View style={{flex: 1}}>
              <Text style={[styles.label, {color: theme.textPrimary}]}>{item.label}</Text>
              {cfg && visible && (
                <Pressable onPress={() => cycleColumn(item.type)}>
                  <Text style={{color: theme.accent, fontSize: 12, fontWeight: '700', marginTop: 4}}>
                    Column {cfg.column + 1} (Tap to move)
                  </Text>
                </Pressable>
              )}
            </View>
            <Switch value={visible} onValueChange={() => toggleWidget(item.type)} />
          </View>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: spacing.lg, paddingTop: 42, gap: 12},
  heading: {fontSize: 24, fontWeight: '900'},
  sub: {fontSize: 13},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  label: {fontSize: 16, fontWeight: '700'},
});
