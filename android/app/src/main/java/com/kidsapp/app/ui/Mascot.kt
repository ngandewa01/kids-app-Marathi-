package com.kidsapp.app.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.core.animateFloat
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.layout.size
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

/**
 * The pineapple character for अ, drawn by the app (no picture file).
 *
 * It pops up when it first appears, sways gently, blinks every few seconds, and when [tap]
 * changes it jumps, opens its mouth wide, and waves.
 */
@Composable
fun PineappleMascot(tap: Int, boxSize: Dp, modifier: Modifier = Modifier) {
    val pop = remember { Animatable(0f) }
    val jump = remember { Animatable(0f) }
    val wave = remember { Animatable(0f) }
    val blink = remember { Animatable(1f) }
    val smile = remember { Animatable(0.6f) }
    val sway by rememberInfiniteTransition(label = "sway").animateFloat(
        initialValue = -1f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1300, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "swayValue",
    )

    // Pop up once, then blink now and then.
    LaunchedEffect(Unit) {
        pop.animateTo(1f, spring(dampingRatio = 0.4f, stiffness = Spring.StiffnessLow))
        while (true) {
            delay(Random.nextLong(2400, 4000))
            blink.animateTo(0.08f, tween(durationMillis = 90))
            blink.animateTo(1f, tween(durationMillis = 120))
        }
    }

    // A tap: jump, open the mouth wide, and wave three times.
    LaunchedEffect(tap) {
        if (tap > 0) {
            coroutineScope {
                launch {
                    jump.animateTo(1f, tween(durationMillis = 180))
                    jump.animateTo(0f, spring(dampingRatio = 0.35f, stiffness = Spring.StiffnessMedium))
                }
                launch {
                    smile.animateTo(1f, tween(durationMillis = 120))
                    smile.animateTo(0.6f, tween(durationMillis = 400))
                }
                launch {
                    repeat(3) {
                        wave.animateTo(1f, tween(durationMillis = 170))
                        wave.animateTo(0f, tween(durationMillis = 170))
                    }
                }
            }
        }
    }

    Canvas(modifier.size(boxSize)) {
        val k = this.size.minDimension / 1000f
        val lift = -jump.value * 80f + sway * 10f
        val popScale = pop.value.coerceAtLeast(0.001f)
        withTransform({
            scale(k, k, Offset.Zero)
        }) {
            withTransform({
                scale(popScale, popScale, Offset(500f, 930f))
                translate(0f, lift)
            }) {
                drawPineapple(
                    blink = blink.value,
                    armAngle = -wave.value * 38f,
                    smile = smile.value,
                )
            }
        }
    }
}

// Everything below is drawn in a 1000 × 1000 design space, scaled to the size on screen.
private val Leaf = Color(0xFF558B2F)
private val LeafDark = Color(0xFF33691E)
private val Outline = Color(0xFFE08E00)
private val Brown = Color(0xFF6D4C41)
private val Mouth = Color(0xFF5D2E0A)
private val Tongue = Color(0xFFFF8A80)
private val Iris = Color(0xFF29B6F6)

private fun DrawScope.drawPineapple(blink: Float, armAngle: Float, smile: Float) {
    // Shadow under the feet.
    drawOval(Color.Black.copy(alpha = 0.14f), topLeft = Offset(330f, 905f), size = Size(340f, 50f))

    // Legs.
    listOf(400f, 600f).forEach { x ->
        drawRoundRect(
            color = Leaf,
            topLeft = Offset(x - 48f, 840f),
            size = Size(96f, 100f),
            cornerRadius = CornerRadius(42f, 42f),
        )
    }

    // Left arm, resting.
    drawLine(Leaf, Offset(285f, 600f), Offset(170f, 690f), strokeWidth = 40f, cap = StrokeCap.Round)

    // Right arm, waving from the shoulder.
    withTransform({ rotate(armAngle, Offset(715f, 610f)) }) {
        drawLine(Leaf, Offset(715f, 610f), Offset(840f, 500f), strokeWidth = 40f, cap = StrokeCap.Round)
        drawCircle(Leaf, radius = 42f, center = Offset(852f, 478f))
    }

    // Crown: five leaves fanning out from the top of the body.
    listOf(-50f, -25f, 0f, 25f, 50f).forEach { angle ->
        drawPath(leaf(500f, 330f, angle, 260f, 72f), if (angle == 0f) LeafDark else Leaf)
    }

    // Body.
    val bodyTop = 300f
    val bodyBottom = 900f
    drawOval(
        brush = Brush.verticalGradient(
            colors = listOf(Color(0xFFFFE082), Color(0xFFFFB300)),
            startY = bodyTop,
            endY = bodyBottom,
        ),
        topLeft = Offset(270f, bodyTop),
        size = Size(460f, bodyBottom - bodyTop),
    )
    drawOval(Outline, topLeft = Offset(270f, bodyTop), size = Size(460f, bodyBottom - bodyTop), style = Stroke(width = 8f))

    // Pineapple skin pattern: small chevrons in rows.
    for (row in 0..4) {
        for (col in -2..2) {
            val x = 500f + col * 78f + if (row % 2 == 0) 0f else 39f
            val y = 410f + row * 95f
            if (kotlin.math.abs(x - 500f) < 185f) {
                drawPath(chevron(x, y), Outline, style = Stroke(width = 7f, cap = StrokeCap.Round))
            }
        }
    }

    // Cheeks.
    drawCircle(Color(0x66FF5252), radius = 42f, center = Offset(360f, 600f))
    drawCircle(Color(0x66FF5252), radius = 42f, center = Offset(640f, 600f))

    // Eyes: white, blue iris, pupil and a shine. They blink by squashing vertically.
    for (cx in listOf(430f, 570f)) {
        withTransform({ scale(1f, blink, Offset(cx, 520f)) }) {
            drawOval(Color.White, topLeft = Offset(cx - 56f, 456f), size = Size(112f, 128f))
            drawOval(Outline, topLeft = Offset(cx - 56f, 456f), size = Size(112f, 128f), style = Stroke(width = 5f))
            drawCircle(Iris, radius = 36f, center = Offset(cx + 4f, 528f))
            drawCircle(Color.Black, radius = 16f, center = Offset(cx + 6f, 532f))
            drawCircle(Color.White, radius = 7f, center = Offset(cx - 6f, 508f))
        }
        // Eyebrow.
        drawLine(Brown, Offset(cx - 44f, 436f), Offset(cx + 44f, 430f), strokeWidth = 16f, cap = StrokeCap.Round)
    }

    // Mouth: a smile that opens wider when the smile value is high.
    val mouth = Path().apply {
        moveTo(425f, 640f)
        quadraticBezierTo(500f, 640f + 230f * smile, 575f, 640f)
        close()
    }
    drawPath(mouth, Mouth)
    drawOval(Tongue, topLeft = Offset(468f, 668f), size = Size(64f, 34f))
}

/** A leaf that starts at (cx, cy), points [angleDeg] from straight up, and is [len] long. */
private fun leaf(cx: Float, cy: Float, angleDeg: Float, len: Float, width: Float): Path {
    val a = Math.toRadians(angleDeg.toDouble())
    val dx = sin(a).toFloat()
    val dy = (-cos(a)).toFloat()
    val px = cos(a).toFloat()
    val py = sin(a).toFloat()
    val tipX = cx + dx * len
    val tipY = cy + dy * len
    val midX = cx + dx * len * 0.5f
    val midY = cy + dy * len * 0.5f
    return Path().apply {
        moveTo(cx, cy)
        quadraticBezierTo(midX + px * width, midY + py * width, tipX, tipY)
        quadraticBezierTo(midX - px * width, midY - py * width, cx, cy)
        close()
    }
}

private fun chevron(x: Float, y: Float): Path = Path().apply {
    moveTo(x - 22f, y + 10f)
    lineTo(x, y - 6f)
    lineTo(x + 22f, y + 10f)
}
