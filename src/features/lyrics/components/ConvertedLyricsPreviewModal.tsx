import React, {useMemo, useState} from 'react';
import {Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {useTheme} from '@/core/theme/ThemeContext';
import {radii, spacing} from '@/core/theme/tokens';
import {LyricsDisplayMode} from '@/core/types';
import {CanonicalLyricsDocument, TimingOrigin} from '../canonical/canonicalSchema';
import {fromCanonicalToLyricsDocument} from '../canonical/lyricsJsonParser';
import {resolveLyricsHierarchyForDisplay} from '../synchronization/lyricsHierarchyResolver';
import {computeSyncState} from '../synchronization/syncEngine';
import {SyncLevelSelector} from './SyncLevelSelector';
import {SynchronizedLyricsView} from './SynchronizedLyricsView';

interface ConvertedLyricsPreviewModalProps {
  visible: boolean;
  onClose: () => void;
  canonicalDoc: CanonicalLyricsDocument;
}

type PreviewTab = 'renderer' | 'hierarchy';

function formatOriginTag(origin: TimingOrigin, needsReview?: boolean): {label: string; tone: 'provider' | 'estimated' | 'manual' | 'review'} {
  if (needsReview) return {label: 'Needs Review', tone: 'review'};
  switch (origin) {
    case 'manually_verified':
      return {label: 'Manual Verified', tone: 'manual'};
    case 'provider':
      return {label: 'Provider', tone: 'provider'};
    case 'aligned':
      return {label: 'Aligned', tone: 'provider'};
    case 'estimated':
      return {label: 'Estimated', tone: 'estimated'};
    default:
      return {label: 'Plain', tone: 'estimated'};
  }
}

/**
 * Strictly read-only preview of the converted CanonicalLyricsDocument.
 * Allows switching between live renderer preview and expandable
 * Track -> Lines -> Words -> Syllables -> Phonemes hierarchy inspection
 * without ever modifying original provider data.
 */
export const ConvertedLyricsPreviewModal: React.FC<ConvertedLyricsPreviewModalProps> = ({
  visible,
  onClose,
  canonicalDoc,
}) => {
  const theme = useTheme();
  const lyricsStyle = useSettingsStore(s => s.lyricsStyle);
  const presentation = useSettingsStore(s => s.lyricsPresentation);
  const lastPositionMs = useLyricsStore(s => s.lastPositionMs);

  const [tab, setTab] = useState<PreviewTab>('renderer');
  const [previewMode, setPreviewMode] = useState<LyricsDisplayMode>('word');
  const [expandedLines, setExpandedLines] = useState<Record<string, boolean>>({});
  const [expandedWords, setExpandedWords] = useState<Record<string, boolean>>({});
  const [expandedSyls, setExpandedSyls] = useState<Record<string, boolean>>({});

  const previewLyricsDoc = useMemo(
    () => fromCanonicalToLyricsDocument(canonicalDoc),
    [canonicalDoc],
  );

  const previewSyncState = useMemo(() => {
    const {resolvedDoc} = resolveLyricsHierarchyForDisplay(previewLyricsDoc, previewMode);
    return computeSyncState(resolvedDoc, lastPositionMs);
  }, [previewLyricsDoc, previewMode, lastPositionMs]);

  const badgeColor = (tone: 'provider' | 'estimated' | 'manual' | 'review') => {
    switch (tone) {
      case 'manual':
      case 'provider':
        return theme.success;
      case 'review':
        return theme.danger;
      default:
        return theme.warning;
    }
  };

  const toggleKey = (
    setter: React.Dispatch<React.SetStateAction<Record<string, boolean>>>,
    id: string,
  ) => {
    setter(prev => ({...prev, [id]: !prev[id]}));
  };

  const mainTrack = canonicalDoc.tracks[0];
  const lines = mainTrack?.lines ?? [];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View
        testID="converted-lyrics-preview-modal"
        style={[styles.container, {backgroundColor: theme.background}]}>
        <View style={[styles.topBar, {borderBottomColor: theme.cardBorder}]}>
          <View style={{flex: 1}}>
            <Text style={[styles.title, {color: theme.textPrimary}]} numberOfLines={1}>
              Converted Lyrics Preview
            </Text>
            <Text style={{color: theme.textSecondary, fontSize: 11}}>
              Read-Only · Original provider snapshot preserved
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close Converted Lyrics Preview"
            onPress={onClose}
            style={[styles.closeBtn, {backgroundColor: theme.surfaceElevated}]}>
            <Text style={{color: theme.textPrimary, fontWeight: '800', fontSize: 12}}>
              ✕ Close
            </Text>
          </Pressable>
        </View>

        <View style={styles.tabRow}>
          <Pressable
            onPress={() => setTab('renderer')}
            style={[
              styles.tabPill,
              {
                backgroundColor: tab === 'renderer' ? theme.accent : theme.surface,
                borderColor: theme.cardBorder,
              },
            ]}>
            <Text style={{color: tab === 'renderer' ? '#FFFFFF' : theme.textPrimary, fontWeight: '800', fontSize: 12}}>
              Live Renderer
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('hierarchy')}
            style={[
              styles.tabPill,
              {
                backgroundColor: tab === 'hierarchy' ? theme.accent : theme.surface,
                borderColor: theme.cardBorder,
              },
            ]}>
            <Text style={{color: tab === 'hierarchy' ? '#FFFFFF' : theme.textPrimary, fontWeight: '800', fontSize: 12}}>
              Hierarchy Inspector ({lines.length} Lines)
            </Text>
          </Pressable>
        </View>

        {tab === 'renderer' ? (
          <View style={styles.rendererWrap}>
            <View style={styles.modeBar}>
              <Text style={{color: theme.textMuted, fontSize: 11, fontWeight: '700'}}>
                LEVEL:
              </Text>
              <SyncLevelSelector mode={previewMode} onChange={setPreviewMode} />
            </View>
            <SynchronizedLyricsView
              document={previewLyricsDoc}
              syncState={previewSyncState}
              styleSettings={lyricsStyle}
              presentation={presentation}
              displayMode={previewMode}
            />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.treeContent}>
            <View style={[styles.trackHeader, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
              <Text style={{color: theme.accent, fontSize: 11, fontWeight: '800'}}>
                TRACK · {mainTrack?.trackType?.toUpperCase() ?? 'MAIN'} ({mainTrack?.id ?? 'trk'})
              </Text>
              <Text style={{color: theme.textSecondary, fontSize: 11}}>
                {canonicalDoc.metadata.title} — v{canonicalDoc.metadata.documentVersion ?? 1} · {lines.length} lines
              </Text>
            </View>

            {lines.map(line => {
              const lineOpen = Boolean(expandedLines[line.id]);
              const lineOrigin = formatOriginTag(line.timingOrigin);
              return (
                <View
                  key={line.id}
                  style={[styles.nodeCard, {backgroundColor: theme.surface, borderColor: theme.cardBorder}]}>
                  <Pressable onPress={() => toggleKey(setExpandedLines, line.id)} style={styles.nodeHeader}>
                    <Text style={{color: theme.textPrimary, fontWeight: '800', flex: 1}}>
                      {lineOpen ? '▾' : '▸'} {line.sequence}. {line.text}
                    </Text>
                    <View style={[styles.badge, {borderColor: badgeColor(lineOrigin.tone)}]}>
                      <Text style={{color: badgeColor(lineOrigin.tone), fontSize: 10, fontWeight: '700'}}>
                        {lineOrigin.label}
                      </Text>
                    </View>
                  </Pressable>
                  <Text style={{color: theme.textMuted, fontSize: 11}}>
                    Line {line.startMs}ms – {line.endMs}ms · {line.words.length} words
                  </Text>

                  {lineOpen && line.words.length > 0 && (
                    <View style={[styles.childGroup, {borderLeftColor: theme.cardBorder}]}>
                      {line.words.map(word => {
                        const wordOpen = Boolean(expandedWords[word.id]);
                        const wOrigin = formatOriginTag(word.timingOrigin, word.needsReview);
                        return (
                          <View key={word.id} style={styles.wordBlock}>
                            <Pressable onPress={() => toggleKey(setExpandedWords, word.id)} style={styles.nodeHeader}>
                              <Text style={{color: theme.textPrimary, fontWeight: '700', flex: 1, fontSize: 13}}>
                                {wordOpen ? '▾' : '▸'} {word.text}
                              </Text>
                              <Text style={{color: theme.textMuted, fontSize: 10, marginRight: 6}}>
                                {word.startMs}–{word.endMs}ms
                              </Text>
                              <Text style={{color: badgeColor(wOrigin.tone), fontSize: 10, fontWeight: '700'}}>
                                {wOrigin.label}
                              </Text>
                            </Pressable>

                            {wordOpen && word.syllables.length > 0 && (
                              <View style={[styles.childGroup, {borderLeftColor: theme.cardBorder}]}>
                                <Text style={{color: theme.textSecondary, fontSize: 11, marginBottom: 4}}>
                                  Joined display: {word.syllables.map(s => s.text).join('')}
                                </Text>
                                {word.syllables.map(syl => {
                                  const sylOpen = Boolean(expandedSyls[syl.id]);
                                  const sOrigin = formatOriginTag(syl.timingOrigin, syl.needsReview);
                                  return (
                                    <View key={syl.id} style={styles.sylBlock}>
                                      <Pressable
                                        onPress={() => toggleKey(setExpandedSyls, syl.id)}
                                        style={styles.nodeHeader}>
                                        <Text style={{color: theme.accent, fontWeight: '700', flex: 1, fontSize: 12}}>
                                          {sylOpen ? '▾' : '▸'} {syl.text}
                                        </Text>
                                        <Text style={{color: theme.textMuted, fontSize: 10, marginRight: 6}}>
                                          {syl.startMs}–{syl.endMs}ms
                                        </Text>
                                        <Text style={{color: badgeColor(sOrigin.tone), fontSize: 10, fontWeight: '700'}}>
                                          {sOrigin.label}
                                        </Text>
                                      </Pressable>

                                      {sylOpen && (
                                        <View style={[styles.childGroup, {borderLeftColor: theme.cardBorder}]}>
                                          {syl.phonemes.length === 0 ? (
                                            <Text style={{color: theme.textMuted, fontSize: 10}}>
                                              No phonemes generated for this syllable.
                                            </Text>
                                          ) : (
                                            syl.phonemes.map(phn => {
                                              const pOrigin = formatOriginTag(phn.timingOrigin, phn.needsReview);
                                              return (
                                                <View key={phn.id} style={styles.phnRow}>
                                                  <Text style={{color: theme.textPrimary, fontWeight: '800', fontSize: 12}}>
                                                    /{phn.ipa}/ ({phn.symbol})
                                                  </Text>
                                                  <Text style={{color: theme.textSecondary, fontSize: 10}}>
                                                    {phn.type} · {phn.startMs}–{phn.endMs}ms
                                                  </Text>
                                                  <Text style={{color: badgeColor(pOrigin.tone), fontSize: 10, fontWeight: '700'}}>
                                                    {pOrigin.label}
                                                    {phn.confidence !== null ? ` (${Math.round(phn.confidence * 100)}%)` : ''}
                                                  </Text>
                                                </View>
                                              );
                                            })
                                          )}
                                        </View>
                                      )}
                                    </View>
                                  );
                                })}
                              </View>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, paddingTop: 36},
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  title: {fontSize: 17, fontWeight: '900'},
  closeBtn: {paddingHorizontal: 12, paddingVertical: 6, borderRadius: radii.pill},
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    gap: 8,
  },
  tabPill: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingVertical: 8,
    alignItems: 'center',
  },
  rendererWrap: {flex: 1},
  modeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  treeContent: {padding: spacing.md, gap: 10, paddingBottom: 36},
  trackHeader: {borderWidth: 1, borderRadius: radii.md, padding: spacing.sm, gap: 4},
  nodeCard: {borderWidth: 1, borderRadius: radii.md, padding: spacing.sm, gap: 6},
  nodeHeader: {flexDirection: 'row', alignItems: 'center', gap: 6},
  badge: {borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2},
  childGroup: {borderLeftWidth: 2, paddingLeft: 10, marginTop: 6, gap: 6},
  wordBlock: {gap: 4},
  sylBlock: {gap: 4},
  phnRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8},
});
