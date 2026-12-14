import {ThemeMode} from '@/core/types';

export interface AppTheme {
  mode: ThemeMode;
  background: string;
  surface: string;
  surfaceElevated: string;
  cardBorder: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  success: string;
  warning: string;
  danger: string;
}

export function createTheme(mode: ThemeMode, accent: string): AppTheme {
  if (mode === 'light') {
    return {
      mode,
      background: '#F4F5F7',
      surface: '#FFFFFF',
      surfaceElevated: '#EBEDF2',
      cardBorder: 'rgba(15, 23, 42, 0.08)',
      textPrimary: '#0F172A',
      textSecondary: '#475569',
      textMuted: '#94A3B8',
      accent,
      success: '#16A34A',
      warning: '#D97706',
      danger: '#DC2626',
    };
  }

  if (mode === 'dark') {
    return {
      mode,
      background: '#0E1117',
      surface: '#161B22',
      surfaceElevated: '#1F2630',
      cardBorder: 'rgba(255, 255, 255, 0.09)',
      textPrimary: '#F8FAFC',
      textSecondary: '#CBD5E1',
      textMuted: '#64748B',
      accent,
      success: '#22C55E',
      warning: '#F59E0B',
      danger: '#EF4444',
    };
  }

  // AMOLED pure black
  return {
    mode: 'amoled',
    background: '#000000',
    surface: '#0A0A0C',
    surfaceElevated: '#141418',
    cardBorder: 'rgba(255, 255, 255, 0.10)',
    textPrimary: '#FFFFFF',
    textSecondary: '#B3B8C4',
    textMuted: '#5A6070',
    accent,
    success: '#22C55E',
    warning: '#F59E0B',
    danger: '#EF4444',
  };
}
