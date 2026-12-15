import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {formatDurationMs} from '@/core/utils/formatTime';
import {EditorMode} from '../store/useLyricsEditorStore';

export interface TimelineSegment {
  id: string;
  label: string;
  startMs: number;
  endMs: number;
  isEstimated: boolean;
  isSelected: boolean;
}

interface LyricsAudioTimelineProps {
  durationMs: number;
  positionMs: number;
  isPlaying: boolean;
  speed: number;
  hasLocalAudio: boolean;
  waveformPeaks: number[];
  mode: EditorMode;
  segments: TimelineSegment[];
  zoomPxPerSec: number;
  onZoomChange: (next: number) => void;
  onTogglePlay: () => void;
  onSeek: (ms: number) => void;
  onSpeedCycle: () => void;
  onPickLocalAudio: () => void;
  onSelectSegment: (id: string) => void;
}

export const LyricsAudioTimeline: React.FC<LyricsAudioTimelineProps> = ({
  durationMs,
  positionMs,
  isPlaying,
  speed,
  hasLocalAudio,
  waveformPeaks,
  mode,
  segments,
  zoomPxPerSec,
  onZoomChange,
  onTogglePlay,
  onSeek,
  onSpeedCycle,
  onPickLocalAudio,
  onSelectSegment,
}) => {
  const theme = useTheme();
  const safeDuration = Math.max(durationMs, 30_000);
  const totalWidth = Math.max(320, Math.round((safeDuration / 1000) * zoomPxPerSec));
  const playheadX = Math.min(totalWidth, Math.max(0, (positionMs / 1000) * zoomPxPerSec));

  const rulerStepSec = zoomPxPerSec >= 100 ? 2 : 5;
  const tickCount = Math.floor(safeDuration / 1000 / rulerStepSec) + 1;

  return (
    <View style={[styles.container, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
      <View style={styles.controlsRow}>
        <Pressable
          onPress={onTogglePlay}
          style={[styles.playBtn, {backgroundColor: theme.accent}]}>
          <Text style={{color: '#FFFFFF', fontWeight: '900', fontSize: 13}}>
            {isPlaying ? '⏸ Pause' : '▶ Play'}
          </Text>
        </Pressable>

        <Text style={[styles.timeText, {color: theme.textPrimary}]}>
          {formatDurationMs(positionMs)} / {formatDurationMs(safeDuration)}
        </Text>

        <View style={styles.rightControls}>
          <Pressable
            onPress={() => onSeek(Math.max(0, positionMs - 2000))}
            style={[styles.miniBtn, {backgroundColor: theme.surfaceElevated}]}>
            <Text style={{color: theme.textSecondary, fontSize: 11, fontWeight: '700'}}>-2s</Text>
          </Pressable>
          <Pressable
            onPress={() => onSeek(Math.min(safeDuration, positionMs + 2000))}
            style={[styles.miniBtn, {backgroundColor: theme.surfaceElevated}]}>
            <Text style={{color: theme.textSecondary, fontSize: 11, fontWeight: '700'}}>+2s</Text>
          </Pressable>
          {hasLocalAudio && (
            <Pressable
              onPress={onSpeedCycle}
              style={[styles.miniBtn, {backgroundColor: theme.surfaceElevated}]}>
              <Text style={{color: theme.accent, fontSize: 11, fontWeight: '800'}}>{speed}x</Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => onZoomChange(Math.max(24, zoomPxPerSec - 24))}
            style={[styles.miniBtn, {backgroundColor: theme.surfaceElevated}]}>
            <Text style={{color: theme.textPrimary, fontSize: 12, fontWeight: '800'}}>🔍-</Text>
          </Pressable>
          <Pressable
            onPress={() => onZoomChange(Math.min(240, zoomPxPerSec + 24))}
            style={[styles.miniBtn, {backgroundColor: theme.surfaceElevated}]}>
            <Text style={{color: theme.textPrimary, fontSize: 12, fontWeight: '800'}}>🔍+</Text>
          </Pressable>
          <Pressable
            onPress={onPickLocalAudio}
            style={[styles.miniBtn, {backgroundColor: theme.surfaceElevated, borderColor: theme.cardBorder, borderWidth: 1}]}>
            <Text style={{color: theme.textPrimary, fontSize: 11, fontWeight: '700'}}>
              {hasLocalAudio ? 'Change Audio' : '+ Load Audio'}
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator style={styles.timelineScroll}>
        <Pressable
          onPress={e => {
            const tapX = e.nativeEvent.locationX;
            const ms = Math.round((tapX / zoomPxPerSec) * 1000);
            onSeek(Math.min(safeDuration, Math.max(0, ms)));
          }}
          style={[styles.trackCanvas, {width: totalWidth}]}>
          {/* Ruler Ticks */}
          <View style={styles.rulerRow}>
            {Array.from({length: tickCount}, (_, i) => {
              const sec = i * rulerStepSec;
              return (
                <Text
                  key={sec}
                  style={[
                    styles.tickLabel,
                    {left: sec * zoomPxPerSec, color: theme.textMuted},
                  ]}>
                  {formatDurationMs(sec * 1000)}
                </Text>
              );
            })}
          </View>

          {/* Waveform Bars (PCM if local audio loaded, otherwise subtle ruler guides) */}
          <View style={styles.waveformRow}>
            {(waveformPeaks.length > 0 ? waveformPeaks : Array.from({length: 40}, () => 0.14)).map(
              (peak, idx, arr) => (
                <View
                  key={idx}
                  style={{
                    width: Math.max(2, totalWidth / arr.length - 2),
                    height: Math.max(4, Math.round(peak * 36)),
                    backgroundColor:
                      waveformPeaks.length > 0 ? theme.textMuted : theme.surfaceElevated,
                    borderRadius: 2,
                    opacity: 0.55,
                  }}
                />
              ),
            )}
          </View>

          {/* Active Mode Segment Blocks */}
          <View style={styles.segmentsLane}>
            {segments.map(seg => {
              if (seg.endMs <= seg.startMs) return null;
              const left = (seg.startMs / 1000) * zoomPxPerSec;
              const width = Math.max(26, ((seg.endMs - seg.startMs) / 1000) * zoomPxPerSec);
              const isPlayingSeg = positionMs >= seg.startMs && positionMs <= seg.endMs;
              return (
                <Pressable
                  key={seg.id}
                  onPress={() => {
                    onSelectSegment(seg.id);
                    onSeek(seg.startMs);
                  }}
                  style={[
                    styles.segmentBlock,
                    {
                      left,
                      width,
                      backgroundColor: seg.isSelected
                        ? theme.accent
                        : isPlayingSeg
                        ? theme.surfaceElevated
                        : theme.background,
                      borderColor: seg.isSelected
                        ? '#FFFFFF'
                        : seg.isEstimated
                        ? theme.warning
                        : theme.success,
                    },
                  ]}>
                  <Text
                    numberOfLines={1}
                    style={{
                      color: seg.isSelected ? '#FFFFFF' : theme.textPrimary,
                      fontSize: 10,
                      fontWeight: '700',
                    }}>
                    {seg.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Playhead Needle */}
          <View
            pointerEvents="none"
            style={[styles.playhead, {left: playheadX, backgroundColor: theme.accent}]}
          />
        </Pressable>
      </ScrollView>

      <Text style={{color: theme.textMuted, fontSize: 10}}>
        Editing Mode: {mode.toUpperCase()} · Tap ruler to seek · Tap segment to select & jump
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.sm,
    gap: 8,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  playBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.pill,
  },
  timeText: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  miniBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  timelineScroll: {
    maxHeight: 118,
  },
  trackCanvas: {
    height: 104,
    position: 'relative',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  rulerRow: {
    height: 16,
    position: 'relative',
  },
  tickLabel: {
    position: 'absolute',
    fontSize: 9,
    fontVariant: ['tabular-nums'],
  },
  waveformRow: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  segmentsLane: {
    height: 32,
    position: 'relative',
  },
  segmentBlock: {
    position: 'absolute',
    height: 28,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    justifyContent: 'center',
  },
  playhead: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
  },
});
