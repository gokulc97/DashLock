import {parseLrc, parsePlainLyrics} from '@/features/lyrics/engine/lrcParser';

describe('lrcParser', () => {
  it('parses standard line-synchronized LRC timestamps', () => {
    const lrc = [
      '[ar:M83]',
      '[ti:Midnight City]',
      '[00:10.50]Waiting in a car',
      '[00:14.00]Waiting for a ride in the dark',
    ].join('\n');

    const res = parseLrc(lrc, 240_000);
    expect(res.syncLevel).toBe('line');
    expect(res.lines).toHaveLength(2);
    expect(res.lines[0]?.startTimeMs).toBe(10_500);
    expect(res.lines[0]?.endTimeMs).toBe(14_000);
    expect(res.lines[0]?.text).toBe('Waiting in a car');
    expect(res.lines[1]?.startTimeMs).toBe(14_000);
  });

  it('parses enhanced LRC word-level timestamps without fabricating syllable timings', () => {
    const elrc = '[00:05.00]<00:05.00>I <00:05.30>really <00:05.80>love <00:06.20>music';
    const res = parseLrc(elrc, 30_000);

    expect(res.syncLevel).toBe('word');
    expect(res.lines[0]?.words).toHaveLength(4);
    expect(res.lines[0]?.words?.[1]?.text).toBe('really');
    expect(res.lines[0]?.words?.[1]?.startTimeMs).toBe(5300);
    expect(res.lines[0]?.words?.[1]?.endTimeMs).toBe(5800);
    expect(res.lines[0]?.words?.[1]?.syllables).toBeUndefined();
  });

  it('parses plain lyrics cleanly', () => {
    const lines = parsePlainLyrics('Line one\n\nLine two');
    expect(lines).toHaveLength(2);
    expect(lines[1]?.text).toBe('Line two');
  });
});
