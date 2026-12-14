# Syllable-Level Lyrics Providers & AI Alignment Research

## 1. LiriQo Investigation (`https://github.com/AlFarrizi-Studio/LiriQo`)
- **License**: MIT License.
- **Supported Formats**: Native syllable/word/character timing (`TTML`, `YRC`, `KRC`, `QRC`, `RichSync`, `WSY`, `LRCX`), standard `LRC`, and plain text.
- **Aggregated Providers (11)**: Apple Music (TTML), Musixmatch (RichSync), Unison, NetEase (YRC), PetitLyrics (WSY), KuGou (KRC), Kuwo (LRCX), Migu (MRC), QQ Music (QRC), LRCLib, YouTube Music.
- **Self-Hosting**: Node.js 20.3+ server exposing `/lyrics`, `/metadata`, `/resolve`, `/lrc`, `/ttml`.
- **Integration Strategy**: Integrated via an independent **`LiriQoProvider`** adapter + native **TTML** & **NetEase YRC/LRC** parsers, so the app is never hard-coupled to any third-party hosted mirror.

## 2. AI Forced Alignment Projects Evaluated
- **ELYSY (`gabrielxcom/elysy`, MIT)**: Demucs vocal separation + WhisperX (Whisper large-v3 + wav2vec2 phoneme alignment) + sequence matching against original lyrics; exports Enhanced LRC/JSON. GPU: ~30–90s, CPU: ~3–8m.
- **AutoKaraoke (`GiacoBot/AutoKaraoke`)**: Local Python pipeline combining vocal separation + syllable-level alignment for karaoke generation.
- **syncalong (`syncalong.readthedocs.io`)**: Whisper word timestamps + dynamic programming sequence alignment to align plain lyrics to audio.
- **Mobile Architecture Decision**: On-device Demucs + WhisperX is impractical on mobile batteries/RAM and streaming DRM prevents capturing Spotify/Apple Music audio. DashLock combines:
  1. Native syllable/word providers (`LiriQoProvider`, `NetEaseProvider`, `LrclibProvider`, `EmbeddedLyricsProvider`, `CustomProvider`),
  2. TTML / YRC / Enhanced LRC parsers,
  3. Optional self-hosted `ELYSY`/`WhisperX` alignment pipeline (`alignmentPipeline.ts`) for legitimately accessible user audio,
  4. `LyricsAlignmentValidator` to reject out-of-order, overlapping, or low-confidence alignments.
