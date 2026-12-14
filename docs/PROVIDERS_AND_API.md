# Lyrics & Weather Provider Configuration

## Lyrics Providers

1. **LRCLIB (`LrclibProvider`)**:
   - Enabled by default. Requires **no API key**.
   - Returns line-synchronized LRC and plain lyrics.
2. **Embedded / Local (`EmbeddedLyricsProvider`)**:
   - Supports local/embedded lyrics including syllable-level structures when available.
3. **Custom / Licensed / WhisperX Alignment API (`CustomProvider`)**:
   - Configure in **Music Sources** (`Endpoint URL` + optional `Bearer Key`).
   - Expected `GET <endpoint>/lyrics?title=...&artist=...` JSON response containing `syllableLines`, `syncedLyrics`, or `plainLyrics`.
   - For forced alignment (e.g., WhisperX + phoneme/syllable aligner), `alignmentPipeline.ts` documents `POST <endpoint>/align`.
4. **Genius (`GeniusProvider`)**:
   - Optional metadata/reference search. Requires a user-supplied Genius API Access Token configured in **Music Sources**.

## Weather Provider

- Uses **Open-Meteo** (`geocoding-api.open-meteo.com` and `api.open-meteo.com`).
- Requires **no API key**. Supports manual city selection or optional `ACCESS_COARSE_LOCATION`.
