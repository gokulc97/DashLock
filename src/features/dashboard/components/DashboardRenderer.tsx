import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {spacing} from '@/core/theme/tokens';
import {WidgetConfig} from '@/core/types';
import {CalendarWidget} from '../widgets/CalendarWidget';
import {ClockWidget} from '../widgets/ClockWidget';
import {LyricsWidget} from '../widgets/LyricsWidget';
import {MusicPlayerWidget} from '../widgets/MusicPlayerWidget';
import {SystemInfoWidget} from '../widgets/SystemInfoWidget';
import {WeatherWidget} from '../widgets/WeatherWidget';

interface DashboardRendererProps {
  onOpenMusic: () => void;
  onOpenLyrics: () => void;
}

export const DashboardRenderer: React.FC<DashboardRendererProps> = ({
  onOpenMusic,
  onOpenLyrics,
}) => {
  const activeProfileId = useSettingsStore(s => s.activeProfileId);
  const profiles = useSettingsStore(s => s.profiles);
  const profile = profiles.find(p => p.id === activeProfileId) ?? profiles[0];
  const visibleWidgets = (profile?.widgets ?? [])
    .filter(w => w.visible)
    .sort((a, b) => a.column - b.column || a.order - b.order);

  const columns = new Map<number, WidgetConfig[]>();
  for (const w of visibleWidgets) {
    const list = columns.get(w.column) ?? [];
    list.push(w);
    columns.set(w.column, list);
  }

  const renderWidget = (w: WidgetConfig) => {
    switch (w.type) {
      case 'music':
        return <MusicPlayerWidget onOpenFullScreen={onOpenMusic} onOpenLyrics={onOpenLyrics} />;
      case 'lyrics':
        return <LyricsWidget onOpenFullScreen={onOpenLyrics} />;
      case 'clock':
        return <ClockWidget />;
      case 'weather':
        return <WeatherWidget />;
      case 'system':
        return <SystemInfoWidget />;
      case 'calendar':
        return <CalendarWidget />;
    }
  };

  return (
    <View style={styles.grid}>
      {Array.from(columns.entries()).map(([colIdx, items]) => (
        <View key={colIdx} style={styles.column}>
          {items.map(w => (
            <View key={w.id} style={{flex: w.heightSpan}}>
              {renderWidget(w)}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  grid: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.md,
  },
  column: {
    flex: 1,
    gap: spacing.md,
  },
});
