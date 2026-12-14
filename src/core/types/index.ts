export type ThemeMode = 'amoled' | 'dark' | 'light';

export type StandByActivationMode =
  | 'charging_and_landscape'
  | 'charging_only'
  | 'landscape_only'
  | 'manual';

export type OnMusicStopBehavior =
  | 'return_to_clock'
  | 'continue_lyrics'
  | 'switch_to_weather'
  | 'stay_last';

export type LyricsPresentationStyle =
  | 'classic_karaoke'
  | 'apple_music'
  | 'minimal_centered'
  | 'floating'
  | 'fullscreen_immersive';

export type ClockFaceStyle = 'digital' | 'analog' | 'flip' | 'minimal';

export type DashboardLayoutMode =
  | 'music_focus'
  | 'fullscreen_lyrics'
  | 'music_clock'
  | 'clock_weather'
  | 'three_column'
  | 'custom';

export type WidgetType =
  | 'clock'
  | 'music'
  | 'lyrics'
  | 'weather'
  | 'system'
  | 'calendar';

export interface WidgetConfig {
  id: string;
  type: WidgetType;
  visible: boolean;
  column: number;
  order: number;
  widthSpan: 1 | 2;
  heightSpan: 1 | 2;
}

export interface DashboardProfile {
  id: string;
  name: string;
  layoutMode: DashboardLayoutMode;
  themeMode: ThemeMode;
  accentColor: string;
  lyricsStyle: LyricsPresentationStyle;
  clockStyle: ClockFaceStyle;
  widgets: WidgetConfig[];
}

export interface LyricsStyleSettings {
  fontSize: number;
  lineSpacing: number;
  fontFamily: 'system' | 'serif' | 'mono';
  activeSyllableColor: string;
  activeWordColor: string;
  inactiveOpacity: number;
  textAlign: 'left' | 'center' | 'right';
  showTranslation: boolean;
  showRomanized: boolean;
  scrollSpeedMs: number;
  backgroundOpacity: number;
}
