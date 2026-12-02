package com.kidsapp.app.ui

import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import android.content.Context
import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kidsapp.core.Badge
import com.kidsapp.core.Item
import kotlin.random.Random

/** Tap target that springs down when pressed and back up when released. Keeps the ripple. */
@Composable
fun Modifier.bouncyClickable(enabled: Boolean = true, onClick: () -> Unit): Modifier {
    val source = remember { MutableInteractionSource() }
    val pressed by source.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.93f else 1f,
        animationSpec = spring(dampingRatio = Spring.DampingRatioMediumBouncy, stiffness = Spring.StiffnessMedium),
        label = "press",
    )
    return this
        .graphicsLayer {
            scaleX = scale
            scaleY = scale
        }
        .clickable(
            interactionSource = source,
            indication = LocalIndication.current,
            enabled = enabled,
            onClick = onClick,
        )
}

/** A picture (emoji or letter) that gently bobs up and down to attract attention. */
@Composable
fun BouncingPicture(text: String, fontSize: TextUnit, modifier: Modifier = Modifier) {
    val transition = rememberInfiniteTransition(label = "bob")
    val lift by transition.animateFloat(
        initialValue = 0f,
        targetValue = -14f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 900, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "lift",
    )
    Text(
        text = text,
        fontSize = fontSize,
        textAlign = TextAlign.Center,
        modifier = modifier.graphicsLayer { translationY = lift },
    )
}

/**
 * Shows an item's picture: its image file if there is one, otherwise its emoji. Items with
 * neither (a letter with no picture yet) show nothing; the caller shows the letter itself.
 */
@Composable
fun ItemPicture(item: Item, emojiSize: TextUnit, imageSize: Dp, modifier: Modifier = Modifier, tap: Int = 0) {
    if (item.animated) {
        AnimatedCharacter(item = item, imageSize = imageSize, tap = tap, modifier = modifier)
        return
    }
    val context = LocalContext.current
    val path = item.image
    val bitmap = remember(path) { path?.let { loadAssetImage(context, it) } }
    val emoji = item.emoji.orEmpty()
    when {
        bitmap != null -> Image(bitmap = bitmap, contentDescription = null, modifier = modifier.size(imageSize))
        emoji.isNotEmpty() -> BouncingPicture(text = emoji, fontSize = emojiSize, modifier = modifier)
        else -> Unit
    }
}

/**
 * A picture with frames: it blinks now and then, and waves when [tap] changes.
 * The frames are separate images, so the character really moves.
 */
@Composable
private fun AnimatedCharacter(item: Item, imageSize: Dp, tap: Int, modifier: Modifier) {
    val context = LocalContext.current
    val frames = remember(item.id) {
        buildMap<String, ImageBitmap?> {
            put("idle", loadAssetImage(context, item.image.orEmpty()))
            item.frames.forEach { (name, path) -> put(name, loadAssetImage(context, path)) }
        }
    }
    var current by remember(item.id) { mutableStateOf("idle") }

    LaunchedEffect(item.id) {
        while (true) {
            delay(Random.nextLong(2400, 4200))
            if (frames["blink"] != null) {
                current = "blink"
                delay(150)
                current = "idle"
            }
        }
    }
    LaunchedEffect(tap) {
        if (tap > 0) {
            listOf("wave1", "wave2", "wave3", "wave4", "wave1", "idle").forEach { name ->
                current = name
                delay(140)
            }
        }
    }

    val bitmap = frames[current] ?: frames["idle"]
    if (bitmap != null) {
        Image(bitmap = bitmap, contentDescription = null, modifier = modifier.size(imageSize))
    }
}

private fun loadAssetImage(context: Context, path: String): ImageBitmap? = runCatching {
    context.assets.open(path).use { BitmapFactory.decodeStream(it) }?.asImageBitmap()
}.getOrNull()

/** Earned stars filled in, unearned ones faded. No animation, for small tiles. */
@Composable
fun StarRow(stars: Int, max: Int = 3, size: TextUnit = 18.sp) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        repeat(max) { i ->
            Text(
                text = "⭐",
                fontSize = size,
                modifier = Modifier.graphicsLayer { alpha = if (i < stars) 1f else 0.25f },
            )
        }
    }
}

/** Stars that pop in one after another. Used on result screens. */
@Composable
fun StarsReveal(stars: Int, max: Int = 3, size: TextUnit = 48.sp) {
    var shown by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { shown = true }
    Row(verticalAlignment = Alignment.CenterVertically) {
        repeat(max) { i ->
            val earned = i < stars
            val scale by animateFloatAsState(
                targetValue = if (shown && earned) 1f else 0.6f,
                animationSpec = tween(durationMillis = 450, delayMillis = i * 250),
                label = "star$i",
            )
            Text(
                text = "⭐",
                fontSize = size,
                modifier = Modifier.graphicsLayer {
                    scaleX = scale
                    scaleY = scale
                    alpha = if (earned) 1f else 0.25f
                },
            )
        }
    }
}

/** Brand-colored header with a large back button, matching the web version's orange bar. */
@Composable
fun TopBar(title: String, backLabel: String, onBack: () -> Unit, trailing: @Composable () -> Unit = {}) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.primary)
            .padding(horizontal = 8.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        IconButton(onClick = onBack, modifier = Modifier.size(56.dp)) {
            Icon(
                imageVector = Icons.Filled.ArrowBack,
                contentDescription = backLabel,
                tint = MaterialTheme.colorScheme.onPrimary,
            )
        }
        Text(
            text = title,
            style = MaterialTheme.typography.titleLarge,
            color = MaterialTheme.colorScheme.onPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f).padding(end = 8.dp),
        )
        trailing()
    }
}

fun Badge.icon(): String = when (this) {
    Badge.NONE -> "🌱"
    Badge.BRONZE -> "🥉"
    Badge.SILVER -> "🥈"
    Badge.GOLD -> "🥇"
}

private data class Particle(
    val vx: Float,
    val vy: Float,
    val dot: Float,
    val color: Color,
)

private val ConfettiColors = listOf(
    Color(0xFFFF7043), Color(0xFFFFCA28), Color(0xFF66BB6A),
    Color(0xFF42A5F5), Color(0xFFAB47BC), Color(0xFFEC407A),
)

/** A burst of colored dots that fly up and fall. Each new [trigger] value fires one burst. */
@Composable
fun Confetti(trigger: Int, modifier: Modifier = Modifier, count: Int = 70) {
    val progress = remember { Animatable(1f) }
    val particles = remember(trigger) {
        List(count) {
            Particle(
                vx = Random.nextFloat() * 1.2f - 0.6f,
                vy = -(0.25f + Random.nextFloat() * 0.5f),
                dot = 8f + Random.nextFloat() * 10f,
                color = ConfettiColors.random(),
            )
        }
    }
    LaunchedEffect(trigger) {
        if (trigger > 0) {
            progress.snapTo(0f)
            progress.animateTo(1f, tween(durationMillis = 1800, easing = LinearEasing))
        }
    }
    Canvas(modifier.fillMaxSize()) {
        val t = progress.value
        if (t < 1f) {
            particles.forEach { p ->
                val x = size.width * (0.5f + p.vx * t)
                val y = size.height * (0.45f + p.vy * t + 1.1f * t * t)
                drawCircle(
                    color = p.color,
                    radius = p.dot * (1f - 0.5f * t),
                    center = Offset(x, y),
                    alpha = 1f - t,
                )
            }
        }
    }
}

/** Wiggles the element each time [trigger] changes. Used as tap feedback on picture cards. */
@Composable
fun Modifier.wiggle(trigger: Int): Modifier {
    val angle = remember { Animatable(0f) }
    LaunchedEffect(trigger) {
        if (trigger > 0) {
            angle.animateTo(
                0f,
                keyframes {
                    durationMillis = 520
                    0f at 0
                    -16f at 80
                    13f at 180
                    -9f at 280
                    5f at 380
                    0f at 520
                },
            )
        }
    }
    return this.graphicsLayer { rotationZ = angle.value }
}

/** Spins the element once each time [trigger] changes. Celebrates a correct answer. */
@Composable
fun Modifier.spinOn(trigger: Int): Modifier {
    val angle = remember { Animatable(0f) }
    LaunchedEffect(trigger) {
        if (trigger > 0) {
            angle.snapTo(0f)
            angle.animateTo(360f, tween(durationMillis = 750, easing = FastOutSlowInEasing))
        }
    }
    return this.graphicsLayer { rotationZ = angle.value }
}

/** Pops the element in from small, turning slightly, and overshoots, each time [key] changes. */
@Composable
fun Modifier.popIn(key: Any?): Modifier {
    val scale = remember { Animatable(0.4f) }
    val turn = remember { Animatable(-20f) }
    LaunchedEffect(key) {
        scale.snapTo(0.4f)
        turn.snapTo(-20f)
        val spring = spring<Float>(dampingRatio = Spring.DampingRatioMediumBouncy, stiffness = Spring.StiffnessLow)
        scale.animateTo(1f, spring)
    }
    LaunchedEffect(key) {
        turn.animateTo(0f, spring<Float>(dampingRatio = Spring.DampingRatioLowBouncy, stiffness = Spring.StiffnessLow))
    }
    return this.graphicsLayer {
        scaleX = scale.value
        scaleY = scale.value
        rotationZ = turn.value
    }
}

/** A slow, gentle breathing scale, so pictures never look frozen. */
@Composable
fun Modifier.breathe(): Modifier {
    val transition = rememberInfiniteTransition(label = "breathe")
    val pulse by transition.animateFloat(
        initialValue = 1f,
        targetValue = 1.05f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1600, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "pulse",
    )
    return this.graphicsLayer {
        scaleX = pulse
        scaleY = pulse
    }
}

/** Squashes wide and short, then springs back, each time [trigger] changes. Tap feedback. */
@Composable
fun Modifier.squash(trigger: Int): Modifier {
    val sx = remember { Animatable(1f) }
    val sy = remember { Animatable(1f) }
    LaunchedEffect(trigger) {
        if (trigger > 0) {
            coroutineScope {
                launch {
                    sx.snapTo(1.22f)
                    sx.animateTo(1f, spring(dampingRatio = Spring.DampingRatioLowBouncy, stiffness = Spring.StiffnessMedium))
                }
                launch {
                    sy.snapTo(0.8f)
                    sy.animateTo(1f, spring(dampingRatio = Spring.DampingRatioLowBouncy, stiffness = Spring.StiffnessMedium))
                }
            }
        }
    }
    return this.graphicsLayer {
        scaleX = sx.value
        scaleY = sy.value
    }
}

/** Gives a tile or card a spoken label for screen readers. */
@Stable
fun Modifier.semanticsLabel(label: String): Modifier = this.semantics { contentDescription = label }
