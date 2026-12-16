import {DashboardProfile, LyricsStyleSettings} from '@/core/types';

export const DEFAULT_LYRICS_STYLE: LyricsStyleSettings = {
  fontSize: 28,
  lineSpacing: 1.35,
  fontFamily: 'poppins',
  activeSyllableColor: '#FF5E7E',
  activeWordColor: '#FFFFFF',
  completedSyllableColor: '#E2E8F0',
  inactiveOpacity: 0.36,
  textAlign: 'center',
  showTranslation: true,
  showRomanized: false,
  scrollSpeedMs: 320,
  backgroundOpacity: 0.85,
};

export const DEFAULT_PROFILES: DashboardProfile[] = [
  {
    id: 'music_night',
    name: 'Music Night',
    layoutMode: 'music_clock',
    themeMode: 'amoled',
    accentColor: '#FF5E7E',
    lyricsStyle: 'apple_music',
    clockStyle: 'minimal',
    widgets: [
      {id: 'w_music', type: 'music', visible: true, column: 0, order: 0, widthSpan: 1, heightSpan: 2},
      {id: 'w_lyrics', type: 'lyrics', visible: true, column: 1, order: 0, widthSpan: 1, heightSpan: 2},
      {id: 'w_clock', type: 'clock', visible: true, column: 0, order: 1, widthSpan: 1, heightSpan: 1},
    ],
  },
  {
    id: 'lyrics_immersive',
    name: 'Lyrics Immersive',
    layoutMode: 'fullscreen_lyrics',
    themeMode: 'amoled',
    accentColor: '#5EEAD4',
    lyricsStyle: 'classic_karaoke',
    clockStyle: 'minimal',
    widgets: [
      {id: 'w_lyrics', type: 'lyrics', visible: true, column: 0, order: 0, widthSpan: 2, heightSpan: 2},
    ],
  },
  {
    id: 'minimal_clock',
    name: 'Minimal Clock',
    layoutMode: 'clock_weather',
    themeMode: 'amoled',
    accentColor: '#F59E0B',
    lyricsStyle: 'minimal_centered',
    clockStyle: 'flip',
    widgets: [
      {id: 'w_clock', type: 'clock', visible: true, column: 0, order: 0, widthSpan: 1, heightSpan: 2},
      {id: 'w_weather', type: 'weather', visible: true, column: 1, order: 0, widthSpan: 1, heightSpan: 1},
      {id: 'w_system', type: 'system', visible: true, column: 1, order: 1, widthSpan: 1, heightSpan: 1},
    ],
  },
  {
    id: 'weather_station',
    name: 'Weather Station',
    layoutMode: 'three_column',
    themeMode: 'dark',
    accentColor: '#38BDF8',
    lyricsStyle: 'floating',
    clockStyle: 'digital',
    widgets: [
      {id: 'w_clock', type: 'clock', visible: true, column: 0, order: 0, widthSpan: 1, heightSpan: 1},
      {id: 'w_weather', type: 'weather', visible: true, column: 1, order: 0, widthSpan: 1, heightSpan: 2},
      {id: 'w_calendar', type: 'calendar', visible: true, column: 2, order: 0, widthSpan: 1, heightSpan: 1},
      {id: 'w_system', type: 'system', visible: true, column: 2, order: 1, widthSpan: 1, heightSpan: 1},
    ],
  },
];
