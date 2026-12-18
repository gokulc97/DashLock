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

/** The only supported lyrics-background treatments. */
export type VisualEffectType =
  | 'none'
  | 'reference_gradient'
  | 'album_art_generated'
  | 'random';

/**
 * A persisted, pre-generated two-colour palette. Black is deliberately not stored here:
 * it is the fixed foundation of every cinematic background renderer.
 */
export interface GeneratedBackgroundPalette {
  id: string;
  primary: string;
  secondary: string;
  generatedAt: number;
}

export interface VisualEffectsSettings {
  /** Retained for backwards-compatible persisted settings; the UI selects an explicit mode. */
  enabled: boolean;
  effectType: VisualEffectType;
  /** Stable until the user explicitly regenerates Random. */
  randomPalette: GeneratedBackgroundPalette;
  /** Kept internal rather than exposed as extra UI clutter. */
  grainIntensity: number; // 0..1
  transitionDurationMs: number;
}
