package com.dashlock.native

import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import com.dashlock.native.models.MusicSessionPayload
import java.io.File
import java.io.FileOutputStream
import java.security.MessageDigest

/**
 * Tracks active Android MediaSessions via MediaSessionManager & MediaController.Callback.
 * Uses event-driven callbacks rather than aggressive polling.
 */
class MediaSessionTracker private constructor(private val context: Context) {

    private val mediaSessionManager: MediaSessionManager? =
        context.getSystemService(Context.MEDIA_SESSION_SERVICE) as? MediaSessionManager

    private val listenerComponent =
        ComponentName(context, DashLockNotificationListenerService::class.java)

    private val mainHandler = Handler(Looper.getMainLooper())
    private var activeController: MediaController? = null
    private var isRegistered = false
    private var lastArtworkHash: String? = null
    private var lastArtworkUri: String? = null
    private var lastArtworkColors: Triple<String, String, String>? = null
    private var lastArtworkTrackKey: String? = null
    private var lastResolvedArtworkPair: Pair<String?, Triple<String, String, String>?> = Pair(null, null)

    var onSessionChanged: ((MusicSessionPayload?) -> Unit)? = null

    private val knownMusicPackages = setOf(
        "com.spotify.music",
        "com.apple.android.music",
        "com.google.android.apps.youtube.music",
        "com.amazon.mp3",
        "com.aspiro.tidal",
        "deezer.android.app",
        "com.soundcloud.android",
        "com.bandcamp.android",
        "org.videolan.vlc",
        "com.maxmpz.audioplayer"
    )

    private val sessionsChangedListener =
        MediaSessionManager.OnActiveSessionsChangedListener { controllers ->
            selectPrimaryController(controllers ?: emptyList())
        }

    private val controllerCallback = object : MediaController.Callback() {
        override fun onPlaybackStateChanged(state: PlaybackState?) {
            emitCurrentSession()
        }

        override fun onMetadataChanged(metadata: MediaMetadata?) {
            emitCurrentSession()
        }

        override fun onSessionDestroyed() {
            activeController?.unregisterCallback(this)
            activeController = null
            refreshActiveSessions()
        }
    }

    fun onListenerConnected() {
        startTracking()
    }

    fun onListenerDisconnected() {
        stopTracking()
        onSessionChanged?.invoke(null)
    }

    fun startTracking() {
        val manager = mediaSessionManager ?: return
        if (!isRegistered) {
            try {
                manager.addOnActiveSessionsChangedListener(sessionsChangedListener, listenerComponent, mainHandler)
                isRegistered = true
            } catch (_: SecurityException) {
                isRegistered = false
                return
            }
        }
        refreshActiveSessions()
    }

    fun stopTracking() {
        val manager = mediaSessionManager ?: return
        if (isRegistered) {
            try {
                manager.removeOnActiveSessionsChangedListener(sessionsChangedListener)
            } catch (_: Exception) {
            }
            isRegistered = false
        }
        activeController?.unregisterCallback(controllerCallback)
        activeController = null
    }

    fun refreshActiveSessions() {
        val manager = mediaSessionManager ?: return
        try {
            val controllers = manager.getActiveSessions(listenerComponent)
            selectPrimaryController(controllers)
        } catch (_: SecurityException) {
            onSessionChanged?.invoke(null)
        }
    }

    fun getCurrentPayload(): MusicSessionPayload? {
        val controller = activeController ?: return null
        return buildPayload(controller)
    }

    fun dispatchTransportAction(action: String, seekPositionMs: Long = 0L): Boolean {
        val controls = activeController?.transportControls ?: return false
        return when (action) {
            "play" -> { controls.play(); true }
            "pause" -> { controls.pause(); true }
            "next" -> { controls.skipToNext(); true }
            "previous" -> { controls.skipToPrevious(); true }
            "seekTo" -> { controls.seekTo(seekPositionMs.coerceAtLeast(0L)); true }
            "seekForward" -> {
                val current = getCurrentPayload()?.positionMs ?: 0L
                controls.seekTo(current + 10_000L)
                true
            }
            "seekBackward" -> {
                val current = getCurrentPayload()?.positionMs ?: 0L
                controls.seekTo((current - 10_000L).coerceAtLeast(0L))
                true
            }
            else -> false
        }
    }

    private fun selectPrimaryController(controllers: List<MediaController>) {
        if (controllers.isEmpty()) {
            activeController?.unregisterCallback(controllerCallback)
            activeController = null
            onSessionChanged?.invoke(null)
            return
        }

        val scored = controllers.sortedByDescending { controller ->
            var score = 0
            val state = controller.playbackState?.state
            if (state == PlaybackState.STATE_PLAYING || state == PlaybackState.STATE_BUFFERING) {
                score += 100
            } else if (state == PlaybackState.STATE_PAUSED) {
                score += 40
            }
            if (knownMusicPackages.contains(controller.packageName)) {
                score += 20
            }
            if (!controller.metadata?.getString(MediaMetadata.METADATA_KEY_TITLE).isNullOrBlank()) {
                score += 10
            }
            score
        }

        val chosen = scored.firstOrNull()
        if (chosen?.sessionToken != activeController?.sessionToken) {
            activeController?.unregisterCallback(controllerCallback)
            activeController = chosen
            chosen?.registerCallback(controllerCallback, mainHandler)
        }
        emitCurrentSession()
    }

    private fun emitCurrentSession() {
        val controller = activeController
        if (controller == null) {
            onSessionChanged?.invoke(null)
            return
        }
        onSessionChanged?.invoke(buildPayload(controller))
    }

    private fun buildPayload(controller: MediaController): MusicSessionPayload {
        val metadata = controller.metadata
        val state = controller.playbackState

        val title = metadata?.getString(MediaMetadata.METADATA_KEY_TITLE)
            ?: metadata?.getString(MediaMetadata.METADATA_KEY_DISPLAY_TITLE)
            ?: ""
        val artist = metadata?.getString(MediaMetadata.METADATA_KEY_ARTIST)
            ?: metadata?.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST)
            ?: ""
        val album = metadata?.getString(MediaMetadata.METADATA_KEY_ALBUM) ?: ""
        val durationMs = metadata?.getLong(MediaMetadata.METADATA_KEY_DURATION) ?: 0L

        val artworkCacheKey = "$artist::$title::${
            metadata?.getString(MediaMetadata.METADATA_KEY_ALBUM_ART_URI)
                ?: metadata?.getString(MediaMetadata.METADATA_KEY_ART_URI)
                ?: ""
        }"
        val artworkResult = if (metadata != null && artworkCacheKey == lastArtworkTrackKey && lastResolvedArtworkPair.first != null) {
            lastResolvedArtworkPair
        } else {
            val resolved = resolveArtworkAndColors(metadata, "$artist::$title")
            if (resolved.first != null) {
                lastArtworkTrackKey = artworkCacheKey
                lastResolvedArtworkPair = resolved
            } else if (artworkCacheKey != lastArtworkTrackKey) {
                lastArtworkTrackKey = artworkCacheKey
                lastResolvedArtworkPair = resolved
            }
            resolved
        }
        val artworkUri = artworkResult.first
        val artworkColors = artworkResult.second

        val nowElapsedMs = SystemClock.elapsedRealtime()
        val nowWallMs = System.currentTimeMillis()
        val playbackStateInt = state?.state ?: PlaybackState.STATE_NONE
        val isPlaying = playbackStateInt == PlaybackState.STATE_PLAYING ||
            playbackStateInt == PlaybackState.STATE_BUFFERING

        val playbackStateStr = when (playbackStateInt) {
            PlaybackState.STATE_PLAYING -> "playing"
            PlaybackState.STATE_PAUSED -> "paused"
            PlaybackState.STATE_BUFFERING -> "buffering"
            PlaybackState.STATE_STOPPED -> "stopped"
            else -> "none"
        }

        val speed = state?.playbackSpeed ?: 1.0f
        val basePos = state?.position ?: 0L
        val lastUpdate = state?.lastPositionUpdateTime ?: 0L
        val computedPosition = if (isPlaying && lastUpdate > 0L) {
            val elapsed = (nowElapsedMs - lastUpdate).coerceAtLeast(0L)
            (basePos + (elapsed * speed).toLong()).coerceAtLeast(0L)
        } else {
            basePos.coerceAtLeast(0L)
        }

        val actions = state?.actions ?: 0L

        return MusicSessionPayload(
            sessionId = controller.sessionToken.toString(),
            packageName = controller.packageName,
            appName = resolveAppName(controller.packageName),
            title = title,
            artist = artist,
            album = album,
            artworkUri = artworkUri,
            artworkPrimaryColor = artworkColors?.first,
            artworkSecondaryColor = artworkColors?.second,
            artworkAccentColor = artworkColors?.third,
            durationMs = durationMs.coerceAtLeast(0L),
            positionMs = if (durationMs > 0L) computedPosition.coerceAtMost(durationMs) else computedPosition,
            isPlaying = isPlaying,
            playbackState = playbackStateStr,
            playbackSpeed = speed,
            canPlay = (actions and PlaybackState.ACTION_PLAY) != 0L || (actions and PlaybackState.ACTION_PLAY_PAUSE) != 0L,
            canPause = (actions and PlaybackState.ACTION_PAUSE) != 0L || (actions and PlaybackState.ACTION_PLAY_PAUSE) != 0L,
            canSkipNext = (actions and PlaybackState.ACTION_SKIP_TO_NEXT) != 0L,
            canSkipPrevious = (actions and PlaybackState.ACTION_SKIP_TO_PREVIOUS) != 0L,
            canSeek = (actions and PlaybackState.ACTION_SEEK_TO) != 0L,
            updatedAt = nowWallMs
        )
    }

    private fun resolveAppName(packageName: String): String {
        return try {
            val pm = context.packageManager
            val appInfo = pm.getApplicationInfo(packageName, 0)
            pm.getApplicationLabel(appInfo).toString()
        } catch (_: PackageManager.NameNotFoundException) {
            packageName
        }
    }

    private fun resolveArtworkAndColors(
        metadata: MediaMetadata?,
        trackKey: String
    ): Pair<String?, Triple<String, String, String>?> {
        if (metadata == null) return Pair(null, null)

        val uriStr = metadata.getString(MediaMetadata.METADATA_KEY_ALBUM_ART_URI)
            ?: metadata.getString(MediaMetadata.METADATA_KEY_ART_URI)
            ?: metadata.getString(MediaMetadata.METADATA_KEY_DISPLAY_ICON_URI)

        // Direct bitmap from metadata
        val directBitmap: Bitmap? = metadata.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART)
            ?: metadata.getBitmap(MediaMetadata.METADATA_KEY_ART)
            ?: metadata.getBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON)

        if (directBitmap != null) {
            val cachedUri = cacheBitmapToFile(directBitmap, trackKey)
            val colors = extractDominantColors(directBitmap)
            lastArtworkColors = colors
            return Pair(cachedUri, colors)
        }

        if (!uriStr.isNullOrBlank()) {
            // For content:// URIs (Apple Music, Spotify), copy into app cache as file:// so RN <Image> can render it
            if (uriStr.startsWith("content://")) {
                val bitmap = loadBitmapFromUri(uriStr)
                if (bitmap != null) {
                    val cachedUri = cacheBitmapToFile(bitmap, trackKey)
                    val colors = extractDominantColors(bitmap)
                    lastArtworkColors = colors
                    return Pair(cachedUri, colors)
                }
            } else if (uriStr.startsWith("http://") || uriStr.startsWith("https://") || uriStr.startsWith("file://")) {
                val bitmap = loadBitmapFromUri(uriStr)
                val colors = if (bitmap != null) extractDominantColors(bitmap) else lastArtworkColors
                if (colors != null) lastArtworkColors = colors
                return Pair(uriStr, colors)
            }
        }

        return Pair(null, null)
    }

    private fun cacheBitmapToFile(bitmap: Bitmap, trackKey: String): String? {
        return try {
            val hashInput = "${trackKey}_${bitmap.width}x${bitmap.height}"
            val hash = MessageDigest.getInstance("MD5").digest(hashInput.toByteArray())
                .joinToString("") { "%02x".format(it) }
            if (hash == lastArtworkHash && lastArtworkUri != null) {
                return lastArtworkUri
            }
            val dir = File(context.cacheDir, "artwork").apply { mkdirs() }
            val file = File(dir, "art_$hash.jpg")
            if (!file.exists()) {
                FileOutputStream(file).use { out ->
                    bitmap.compress(Bitmap.CompressFormat.JPEG, 90, out)
                }
            }
            val uri = "file://${file.absolutePath}"
            lastArtworkHash = hash
            lastArtworkUri = uri
            uri
        } catch (_: Exception) {
            null
        }
    }

    private fun loadBitmapFromUri(uriStr: String?): Bitmap? {
        if (uriStr.isNullOrBlank()) return null
        return try {
            val opts = BitmapFactory.Options().apply { inSampleSize = 8 }
            if (uriStr.startsWith("content://")) {
                context.contentResolver.openInputStream(Uri.parse(uriStr))?.use {
                    BitmapFactory.decodeStream(it, null, opts)
                }
            } else if (uriStr.startsWith("file://")) {
                BitmapFactory.decodeFile(Uri.parse(uriStr).path, opts)
            } else {
                null
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun extractDominantColors(bitmap: Bitmap): Triple<String, String, String> {
        val w = bitmap.width
        val h = bitmap.height
        if (w <= 0 || h <= 0) return Triple("#1E293B", "#0F172A", "#FF5E7E")

        val stepX = (w / 10).coerceAtLeast(1)
        val stepY = (h / 10).coerceAtLeast(1)

        var rSum = 0L
        var gSum = 0L
        var bSum = 0L
        var count = 0L

        var bestSat = -1f
        var vibrantColor = Color.rgb(255, 94, 126)
        val hsv = FloatArray(3)

        var y = 0
        while (y < h) {
            var x = 0
            while (x < w) {
                val px = bitmap.getPixel(x, y)
                val r = Color.red(px)
                val g = Color.green(px)
                val b = Color.blue(px)
                rSum += r
                gSum += g
                bSum += b
                count++

                Color.RGBToHSV(r, g, b, hsv)
                val score = hsv[1] * (0.4f + 0.6f * hsv[2])
                if (hsv[2] > 0.25f && score > bestSat) {
                    bestSat = score
                    vibrantColor = px
                }
                x += stepX
            }
            y += stepY
        }

        val avgR = if (count > 0) (rSum / count).toInt().coerceIn(0, 255) else 30
        val avgG = if (count > 0) (gSum / count).toInt().coerceIn(0, 255) else 41
        val avgB = if (count > 0) (bSum / count).toInt().coerceIn(0, 255) else 59

        val primaryHex = String.format("#%02X%02X%02X", avgR, avgG, avgB)
        val secondaryHex = String.format(
            "#%02X%02X%02X",
            (avgR * 0.55f).toInt(),
            (avgG * 0.55f).toInt(),
            (avgB * 0.55f).toInt()
        )
        val accentHex = String.format(
            "#%02X%02X%02X",
            Color.red(vibrantColor),
            Color.green(vibrantColor),
            Color.blue(vibrantColor)
        )
        return Triple(primaryHex, secondaryHex, accentHex)
    }

    companion object {
        @Volatile
        private var INSTANCE: MediaSessionTracker? = null

        fun getInstance(context: Context): MediaSessionTracker {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: MediaSessionTracker(context.applicationContext).also { INSTANCE = it }
            }
        }
    }
}
