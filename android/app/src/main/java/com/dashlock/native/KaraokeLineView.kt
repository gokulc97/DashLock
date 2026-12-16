package com.dashlock.native

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Shader
import android.text.StaticLayout
import android.text.TextPaint
import android.view.Choreographer
import android.view.View
import androidx.core.graphics.ColorUtils
import com.facebook.react.uimanager.PixelUtil
import kotlin.math.max
import kotlin.math.min

class KaraokeLineView(context: Context) : View(context) {

    data class SyllableSpan(
        val startChar: Int,
        val endChar: Int,
        val startMs: Double,
        val endMs: Double
    )

    private var lineText: String = ""
    private var syllables: List<SyllableSpan> = emptyList()
    private var fontSizeSp: Float = 24f
    private var fontFamilyName: String? = null
    private var lineSpacingMult: Float = 1.24f
    private var textAlignName: String? = "center"
    private var highlightMode: String = "syllable"

    private var isActiveLine: Boolean = false
    private var isPastLine: Boolean = false

    private var basePositionMs: Double = 0.0
    private var baseUpdatedAtMs: Double = 0.0
    private var isPlaying: Boolean = false
    private var playbackSpeed: Double = 1.0

    private var activeColor: Int = Color.WHITE
    private var completedColor: Int = Color.argb(150, 255, 255, 255)
    private var upcomingColor: Int = Color.argb(82, 255, 255, 255)
    private var glowColor: Int = Color.argb(145, 255, 255, 255)

    private val textPaint = TextPaint()
    private var cachedLayout: StaticLayout? = null
    private var cachedLayoutWidth: Int = -1
    private var layoutDirty: Boolean = true

    private var stopPositions = FloatArray(128)
    private var stopColors = IntArray(128)
    private var stopCount = 0

    private var isAttached = false
    private var frameScheduled = false

    private val frameCallback = Choreographer.FrameCallback {
        frameScheduled = false
        if (!isAttached || !isActiveLine || !isPlaying) return@FrameCallback
        invalidate()
        scheduleNextFrameIfNeeded()
    }

    init {
        setWillNotDraw(false)
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        isAttached = true
        scheduleNextFrameIfNeeded()
    }

    override fun onDetachedFromWindow() {
        isAttached = false
        stopFrameLoop()
        super.onDetachedFromWindow()
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        if (w != oldw) {
            layoutDirty = true
        }
    }

    fun setLineText(value: String) {
        if (value != lineText) {
            lineText = value
            layoutDirty = true
            invalidate()
        }
    }

    fun setSyllableSpans(spans: List<SyllableSpan>) {
        syllables = spans
        invalidate()
    }

    fun setFontSizeSp(sp: Float) {
        if (sp != fontSizeSp) {
            fontSizeSp = sp
            layoutDirty = true
            invalidate()
        }
    }

    fun setFontFamilyName(family: String?) {
        if (family != fontFamilyName) {
            fontFamilyName = family
            layoutDirty = true
            invalidate()
        }
    }

    fun setLineSpacingMult(mult: Float) {
        if (mult != lineSpacingMult) {
            lineSpacingMult = mult
            layoutDirty = true
            invalidate()
        }
    }

    fun setTextAlignName(align: String?) {
        if (align != textAlignName) {
            textAlignName = align
            layoutDirty = true
            invalidate()
        }
    }

    fun setHighlightMode(mode: String?) {
        val normalized = if (mode == "word") "word" else "syllable"
        if (normalized != highlightMode) {
            highlightMode = normalized
            invalidate()
        }
    }

    fun setLineStates(active: Boolean, past: Boolean) {
        if (active != isActiveLine || past != isPastLine) {
            isActiveLine = active
            isPastLine = past
            if (isActiveLine && isPlaying) {
                scheduleNextFrameIfNeeded()
            } else {
                stopFrameLoop()
            }
            invalidate()
        }
    }

    fun setPlaybackSnapshot(posMs: Double, updatedAtMs: Double, playing: Boolean, speed: Double) {
        basePositionMs = posMs
        baseUpdatedAtMs = updatedAtMs
        isPlaying = playing
        playbackSpeed = if (speed > 0.0) speed else 1.0
        if (isActiveLine && isPlaying) {
            scheduleNextFrameIfNeeded()
        } else {
            stopFrameLoop()
        }
        invalidate()
    }

    fun setThemeColors(active: Int, completed: Int, upcoming: Int, glow: Int) {
        activeColor = active
        completedColor = completed
        upcomingColor = upcoming
        glowColor = glow
        invalidate()
    }

    private fun scheduleNextFrameIfNeeded() {
        if (!isAttached || !isActiveLine || !isPlaying || frameScheduled) return
        frameScheduled = true
        Choreographer.getInstance().postFrameCallback(frameCallback)
    }

    private fun stopFrameLoop() {
        if (frameScheduled) {
            Choreographer.getInstance().removeFrameCallback(frameCallback)
            frameScheduled = false
        }
    }

    private fun ensureLayout(): StaticLayout? {
        if (lineText.isEmpty() || width <= 0) return null
        if (!layoutDirty && cachedLayout != null && cachedLayoutWidth == width) {
            return cachedLayout
        }
        KaraokeTextLayoutHelper.configurePaint(textPaint, fontSizeSp, fontFamilyName)
        cachedLayout = KaraokeTextLayoutHelper.buildStaticLayout(
            text = lineText,
            paint = textPaint,
            widthPx = width,
            textAlign = textAlignName,
            lineSpacingMult = lineSpacingMult
        )
        cachedLayoutWidth = width
        layoutDirty = false
        return cachedLayout
    }

    private fun computeLivePositionMs(): Double {
        if (!isPlaying) return basePositionMs
        val elapsed = (System.currentTimeMillis().toDouble() - baseUpdatedAtMs).coerceAtLeast(0.0)
        return basePositionMs + elapsed * playbackSpeed
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val layout = ensureLayout() ?: return
        val padY = KaraokeTextLayoutHelper.verticalGlowPadPx().toFloat()

        canvas.save()
        canvas.translate(0f, padY)

        if (!isActiveLine || syllables.isEmpty()) {
            textPaint.shader = null
            textPaint.clearShadowLayer()
            textPaint.color = when {
                isActiveLine -> activeColor
                isPastLine -> completedColor
                else -> upcomingColor
            }
            layout.draw(canvas)
            canvas.restore()
            return
        }

        val livePosMs = computeLivePositionMs()
        for (rowIdx in 0 until layout.lineCount) {
            drawActiveRow(canvas, layout, rowIdx, livePosMs, layout.lineCount)
        }

        // Guarantee paint alpha never stays tinted by a partial/inactive draw
        textPaint.shader = null
        textPaint.clearShadowLayer()
        textPaint.color = Color.WHITE
        canvas.restore()

        if (isActiveLine && isPlaying) {
            scheduleNextFrameIfNeeded()
        }
    }

    private fun drawActiveRow(
        canvas: Canvas,
        layout: StaticLayout,
        rowIdx: Int,
        livePosMs: Double,
        totalRows: Int
    ) {
        val rowStartChar = layout.getLineStart(rowIdx)
        val rowEndChar = layout.getLineVisibleEnd(rowIdx)
        val rowLeft = layout.getLineLeft(rowIdx)
        val rowRight = layout.getLineRight(rowIdx)
        val rowTop = layout.getLineTop(rowIdx).toFloat()
        val rowBottom = layout.getLineBottom(rowIdx).toFloat()
        val padY = KaraokeTextLayoutHelper.verticalGlowPadPx().toFloat()
        val clipTop = if (rowIdx == 0) rowTop - padY else rowTop
        val clipBottom = if (rowIdx == totalRows - 1) rowBottom + padY else rowBottom
        val rowSpan = rowRight - rowLeft

        if (rowSpan <= 0.5f || rowEndChar <= rowStartChar) return

        val rowSpans = syllables.filter { it.endChar > rowStartChar && it.startChar < rowEndChar }
        if (rowSpans.isEmpty()) {
            textPaint.shader = null
            textPaint.clearShadowLayer()
            textPaint.color = activeColor
            canvas.save()
            canvas.clipRect(0f, clipTop, width.toFloat(), clipBottom)
            layout.draw(canvas)
            canvas.restore()
            return
        }

        data class VisualSpan(
            val xStart: Float,
            val xEnd: Float,
            val startMs: Double,
            val endMs: Double
        )

        val visualSpans = rowSpans.map { sp ->
            val cs = max(sp.startChar, rowStartChar).coerceIn(0, lineText.length)
            val ce = min(sp.endChar, rowEndChar).coerceIn(0, lineText.length)
            val rawA = layout.getPrimaryHorizontal(cs)
            val rawB = if (ce >= rowEndChar) rowRight else layout.getPrimaryHorizontal(ce)
            VisualSpan(
                xStart = min(rawA, rawB).coerceIn(rowLeft, rowRight),
                xEnd = max(rawA, rawB).coerceIn(rowLeft, rowRight),
                startMs = sp.startMs,
                endMs = sp.endMs
            )
        }.sortedBy { it.xStart }

        // Fast path: all segments in this row are completed -> draw solid full bright white (never dim!)
        if (visualSpans.all { livePosMs >= it.endMs }) {
            textPaint.shader = null
            textPaint.clearShadowLayer()
            textPaint.color = activeColor
            canvas.save()
            canvas.clipRect(0f, clipTop, width.toFloat(), clipBottom)
            layout.draw(canvas)
            canvas.restore()
            return
        }

        // Fast path: all segments in this row are upcoming -> draw solid upcoming dim grey
        if (visualSpans.all { livePosMs < it.startMs }) {
            textPaint.shader = null
            textPaint.clearShadowLayer()
            textPaint.color = upcomingColor
            canvas.save()
            canvas.clipRect(0f, clipTop, width.toFloat(), clipBottom)
            layout.draw(canvas)
            canvas.restore()
            return
        }

        stopCount = 0
        var glowClipLeft = Float.POSITIVE_INFINITY
        var glowClipRight = Float.NEGATIVE_INFINITY
        val featherPx = PixelUtil.toPixelFromDIP(8f)

        val firstSpan = visualSpans.first()
        val firstColor = evalCumulativeColor(firstSpan.startMs, livePosMs)
        addStop(0f, firstColor)

        for (i in visualSpans.indices) {
            val sp = visualSpans[i]
            val segW = (sp.xEnd - sp.xStart).coerceAtLeast(1f)
            val localFeather = min(featherPx, segW * 0.45f)

            if (livePosMs < sp.startMs) {
                addStop((sp.xStart - rowLeft) / rowSpan, upcomingColor)
                addStop((sp.xEnd - rowLeft) / rowSpan, upcomingColor)
            } else if (livePosMs >= sp.endMs) {
                // Completed syllables/words in current active line NEVER dim back down — stay bright white
                addStop((sp.xStart - rowLeft) / rowSpan, activeColor)
                addStop((sp.xEnd - rowLeft) / rowSpan, activeColor)
            } else if (highlightMode == "word") {
                // WORD mode: illuminate & glow the COMPLETE active word uniformly as one unit (zero intra-word sweep)
                addStop((sp.xStart - rowLeft) / rowSpan, activeColor)
                addStop((sp.xEnd - rowLeft) / rowSpan, activeColor)
                glowClipLeft = min(glowClipLeft, sp.xStart)
                glowClipRight = max(glowClipRight, sp.xEnd)
            } else {
                // SYLLABLE mode: smooth progressive liquid sweep 0% -> 100% across [xStart, xEnd]
                val dur = (sp.endMs - sp.startMs).coerceAtLeast(1.0)
                val progress = ((livePosMs - sp.startMs) / dur).coerceIn(0.0, 1.0).toFloat()
                val mappedSweepX = (sp.xStart - localFeather) + (segW + 2f * localFeather) * progress
                val leftEdge = mappedSweepX - localFeather
                val rightEdge = mappedSweepX + localFeather

                fun sweepColorAt(x: Float): Int {
                    if (x <= leftEdge) return activeColor
                    if (x >= rightEdge) return upcomingColor
                    val t = ((x - leftEdge) / max(0.5f, rightEdge - leftEdge)).coerceIn(0f, 1f)
                    return ColorUtils.blendARGB(activeColor, upcomingColor, t)
                }

                addStop((sp.xStart - rowLeft) / rowSpan, sweepColorAt(sp.xStart))
                if (leftEdge > sp.xStart + 0.25f && leftEdge < sp.xEnd - 0.25f) {
                    addStop((leftEdge - rowLeft) / rowSpan, activeColor)
                }
                if (rightEdge > sp.xStart + 0.25f && rightEdge < sp.xEnd - 0.25f) {
                    addStop((rightEdge - rowLeft) / rowSpan, upcomingColor)
                }
                addStop((sp.xEnd - rowLeft) / rowSpan, sweepColorAt(sp.xEnd))

                if (rightEdge > sp.xStart) {
                    glowClipLeft = min(glowClipLeft, sp.xStart)
                    glowClipRight = max(glowClipRight, min(sp.xEnd, rightEdge))
                }
            }

            // Sharp cumulative transition across spaces between complete word/syllable units
            if (i < visualSpans.size - 1) {
                val nextSp = visualSpans[i + 1]
                val nextStartX = max(sp.xEnd, nextSp.xStart)
                if (nextStartX > sp.xEnd + 0.5f) {
                    val leftIsLit = livePosMs >= sp.startMs
                    val rightIsLit = livePosMs >= nextSp.startMs
                    if (leftIsLit && !rightIsLit) {
                        val gapMid = (sp.xEnd + nextStartX) * 0.5f
                        addStop(((gapMid - 0.5f) - rowLeft) / rowSpan, activeColor)
                        addStop(((gapMid + 0.5f) - rowLeft) / rowSpan, upcomingColor)
                    } else {
                        val gapMid = (sp.xEnd + nextStartX) * 0.5f
                        val rightColor = evalCumulativeColor(nextSp.startMs, livePosMs)
                        addStop((gapMid - rowLeft) / rowSpan, rightColor)
                    }
                }
            }
        }

        val lastSpan = visualSpans.last()
        val lastColor = if (livePosMs >= lastSpan.endMs) activeColor else upcomingColor
        addStop(1f, lastColor)

        val positions = stopPositions.copyOf(stopCount)
        val colors = stopColors.copyOf(stopCount)

        // Pass 1: Restrained Apple Music luminous aura strictly behind the currently active segment
        if (glowClipRight > glowClipLeft) {
            val glowRadius = PixelUtil.toPixelFromDIP(9f)
            val glowPadX = PixelUtil.toPixelFromDIP(4f)

            canvas.save()
            canvas.clipRect(glowClipLeft - glowPadX, rowTop - padY, glowClipRight + glowPadX, rowBottom + padY)
            textPaint.shader = null
            textPaint.color = ColorUtils.setAlphaComponent(activeColor, 110)
            textPaint.setShadowLayer(glowRadius, 0f, 0f, glowColor)
            layout.draw(canvas)
            textPaint.clearShadowLayer()
            canvas.restore()
        }

        // Pass 2: Reset paint color to opaque WHITE (alpha = 255) so LinearGradient alpha is NEVER attenuated!
        textPaint.clearShadowLayer()
        textPaint.color = Color.WHITE
        textPaint.shader = LinearGradient(
            rowLeft, 0f, rowRight, 0f,
            colors, positions, Shader.TileMode.CLAMP
        )

        canvas.save()
        canvas.clipRect(0f, clipTop, width.toFloat(), clipBottom)
        layout.draw(canvas)
        canvas.restore()
        textPaint.shader = null
    }

    private fun evalCumulativeColor(startMs: Double, livePosMs: Double): Int {
        return if (livePosMs >= startMs) activeColor else upcomingColor
    }

    private fun addStop(rawFraction: Float, color: Int) {
        if (stopCount >= stopPositions.size) {
            stopPositions = stopPositions.copyOf(stopPositions.size * 2)
            stopColors = stopColors.copyOf(stopColors.size * 2)
        }
        val prev = if (stopCount > 0) stopPositions[stopCount - 1] else 0f
        val clamped = rawFraction.coerceIn(prev, 1f)
        if (
            stopCount >= 2 &&
            kotlin.math.abs(clamped - prev) < 0.0001f &&
            kotlin.math.abs(prev - stopPositions[stopCount - 2]) < 0.0001f
        ) {
            stopColors[stopCount - 1] = color
            return
        }
        stopPositions[stopCount] = clamped
        stopColors[stopCount] = color
        stopCount++
    }
}
