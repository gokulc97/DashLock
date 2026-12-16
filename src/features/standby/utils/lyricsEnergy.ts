import {VisualEffectType} from '@/core/types';
import {ActiveSyncState, LyricsDocument} from '@/features/lyrics/models/lyrics';

export interface VisualEffectPresetOption {
  id: VisualEffectType;
  label: string;
  desc: string;
  badge: string;
}

export const VISUAL_EFFECT_OPTIONS: readonly VisualEffectPresetOption[] = [
  {
    id: 'fluid_flow',
    label: 'Fluid Gradient Flow',
    desc: 'Silky moving gradient ribbons (30% color on 70% pure black)',
    badge: 'FLOW',
  },
  {
    id: 'moving_grid',
    label: 'Moving Grid Lines',
    desc: 'Scrolling kinetic grid lines accelerating with vocal word speed',
    badge: 'GRID',
  },
  {
    id: 'solid_prism',
    label: 'Solid Color Panels',
    desc: 'Crisp matte color blocks & geometric slats on 70% black',
    badge: 'SOLID',
  },
  {
    id: 'chromatic_horizon',
    label: 'Chromatic Horizon',
    desc: 'Deep black canvas with luminous edge horizon gradient sweep',
    badge: 'HORIZON',
  },
  {
    id: 'neon_scanlines',
    label: 'Cadence Pulse Bars',
    desc: 'Word-reactive horizon bars & acoustic ripple rings',
    badge: 'PULSE',
  },
  {
    id: 'vector_lattice',
    label: 'Vector Lattice',
    desc: 'Rotating geometric lattice responding to fast lyric passages',
    badge: 'LATTICE',
  },
  {
    id: 'none',
    label: 'None',
    desc: 'Pure distraction-free background with zero effects',
    badge: 'OFF',
  },
];

const VALID_NEW_EFFECTS = new Set<string>(VISUAL_EFFECT_OPTIONS.map(o => o.id));

export function normalizeVisualEffectType(raw?: string | null): VisualEffectType {
  if (raw && VALID_NEW_EFFECTS.has(raw)) {
    return raw as VisualEffectType;
  }
  return 'fluid_flow';
}

export interface LyricsCadenceMetrics {
  /** Normalized 0.12..1.0 movement intensity derived from active word cadence */
  speedEnergy: number;
  /** Distinct token advancing on each word/line transition to trigger subtle reactive impulses */
  wordBeatKey: string;
  /** True during rapid word changes / fast lyric sections */
  isFastPassage: boolean;
}

/**
 * Estimates vocal/word cadence from synchronized timestamps without inspecting DRM audio.
 * Fast passages (e.g. rapid lyrics <= 420ms per word) smoothly elevate speedEnergy toward 1.0.
 */
export function computeLyricsCadence(
  document: LyricsDocument | null,
  syncState: ActiveSyncState,
  isPlaying: boolean,
  playbackSpeed = 1,
): LyricsCadenceMetrics {
  if (!isPlaying) {
    return {speedEnergy: 0.12, wordBeatKey: 'paused', isFastPassage: false};
  }

  const speed = playbackSpeed > 0 ? playbackSpeed : 1;
  const line =
    document && syncState.lineIndex >= 0
      ? document.lines[syncState.lineIndex]
      : undefined;

  let avgWordDurMs = 620;
  if (line) {
    const words = line.words ?? [];
    if (words.length > 0 && syncState.wordIndex >= 0 && syncState.wordIndex < words.length) {
      // Smooth local window over up to 3 words around the active word
      const fromIdx = Math.max(0, syncState.wordIndex - 1);
      const toIdx = Math.min(words.length - 1, syncState.wordIndex + 1);
      let sum = 0;
      let count = 0;
      for (let i = fromIdx; i <= toIdx; i++) {
        const w = words[i]!;
        const dur = Math.max(80, w.endTimeMs - w.startTimeMs);
        sum += dur;
        count++;
      }
      if (count > 0) {
        avgWordDurMs = sum / count / speed;
      }
    } else if (line.endTimeMs > line.startTimeMs) {
      const tokenCount = Math.max(1, line.text.trim().split(/\s+/).filter(Boolean).length);
      avgWordDurMs = (line.endTimeMs - line.startTimeMs) / tokenCount / speed;
    }
  }

  // Map 950ms+ (slow ballad -> 0.16) down to 200ms (very fast lyrics -> 1.0)
  const raw = (950 - Math.min(950, Math.max(180, avgWordDurMs))) / (950 - 180);
  const speedEnergy = Math.round(Math.max(0.16, Math.min(1, 0.16 + raw * 0.84)) * 100) / 100;

  return {
    speedEnergy,
    wordBeatKey: `${syncState.lineIndex}:${syncState.wordIndex}`,
    isFastPassage: avgWordDurMs <= 420,
  };
}

/**
 * Ensures any hex color renders within an alpha budget compatible with
 * the 70% black / 30% color visual distribution rule.
 */
export function hexWithBudgetAlpha(colorHex: string | undefined, alpha: number, fallback = '#FF5E7E'): string {
  const safeAlpha = Math.max(0, Math.min(1, alpha)).toFixed(3);
  const raw = (colorHex || fallback).trim();
  const hexMatch = raw.match(/^#([0-9a-fA-F]{6})$/);
  if (hexMatch) {
    const intVal = parseInt(hexMatch[1]!, 16);
    const r = (intVal >> 16) & 255;
    const g = (intVal >> 8) & 255;
    const b = intVal & 255;
    return `rgba(${r}, ${g}, ${b}, ${safeAlpha})`;
  }
  const shortMatch = raw.match(/^#([0-9a-fA-F]{3})$/);
  if (shortMatch) {
    const s = shortMatch[1]!;
    const r = parseInt(s[0]! + s[0]!, 16);
    const g = parseInt(s[1]! + s[1]!, 16);
    const b = parseInt(s[2]! + s[2]!, 16);
    return `rgba(${r}, ${g}, ${b}, ${safeAlpha})`;
  }
  return raw;
}
