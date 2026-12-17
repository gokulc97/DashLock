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
  | 'fullscreen_immersive'
  | 'active_word'
  | 'chat_messages';

export type LyricsDisplayMode = 'line' | 'word' | 'syllable' | 'phoneme';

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

export interface ModeLyricsColors {
  activeColor?: string;
  completedColor?: string;
}

export type LyricsFontFamily = 'poppins' | 'raybees' | 'system' | 'serif' | 'mono';

export interface LyricsStyleSettings {
  fontSize: number;
  lineSpacing: number;
  fontFamily: LyricsFontFamily;
  activeSyllableColor: string;
  activeWordColor: string;
  completedSyllableColor: string;
  modeColors?: Partial<Record<LyricsDisplayMode, ModeLyricsColors>>;
  inactiveOpacity: number;
  textAlign: 'left' | 'center' | 'right';
  showTranslation: boolean;
  showRomanized: boolean;
  scrollSpeedMs: number;
  backgroundOpacity: number;
}

export type VisualEffectType =
  | 'fluid_flow'
  | 'moving_grid'
  | 'solid_prism'
  | 'chromatic_horizon'
  | 'neon_scanlines'
  | 'vector_lattice'
  | 'none';

export interface VisualEffectsSettings {
  enabled: boolean;
  effectType: VisualEffectType;
  glowIntensity: number; // 0..1
  backgroundBlur: number; // 0..1
  particleDensity: number; // 0.2..1
  animationSpeed: number; // 0.5..2
  colorIntensity: number; // 0..1
  useArtworkColors: boolean;
  dynamicAccentColor: boolean;
  backgroundOpacity: number; // 0..1
  amoledOptimized: boolean;
  performanceMode: boolean;
  reactToLyricsSpeed?: boolean;
  showOnLyricsCard?: boolean;
}
