package com.kidsapp.app.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kidsapp.app.audio.Feedback
import com.kidsapp.core.AppContent
import com.kidsapp.core.Category

/**
 * Finger tracing for letters and digits. A faint guide shows the symbol; the child draws over it.
 * Strokes are kept as points with null separators between them, so lifting the finger ends a stroke.
 */
@Composable
fun TraceScreen(
    content: AppContent,
    category: Category,
    soundOn: Boolean,
    voiceOn: Boolean,
    feedback: Feedback,
    onBack: () -> Unit,
) {
    val items = remember(category.id) { category.items.filter { it.isTraceable } }
    if (items.isEmpty()) {
        Text(text = content.text("back"), modifier = Modifier.padding(16.dp))
        return
    }

    var index by rememberSaveable { mutableIntStateOf(0) }
    var celebrate by remember { mutableIntStateOf(0) }
    val item = items[index.coerceIn(0, items.lastIndex)]
    val strokes = remember(item.id) { mutableStateListOf<Offset?>() }

    LaunchedEffect(item.id) { feedback.say(item.spoken, voiceOn) }

    val ink = MaterialTheme.colorScheme.primary
    val guide = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.12f)

    Box(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier.fillMaxSize().padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            TopBar(
                title = content.text("trace") + " · " + category.title,
                backLabel = content.text("back"),
                onBack = onBack,
            )

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .background(Color.White, RoundedCornerShape(32.dp))
                    .pointerInput(item.id) {
                        detectDragGestures(
                            onDragStart = { offset ->
                                strokes.add(null)
                                strokes.add(offset)
                            },
                            onDrag = { change, _ ->
                                change.consume()
                                strokes.add(change.position)
                            },
                            onDragEnd = { strokes.add(null) },
                            onDragCancel = { strokes.add(null) },
                        )
                    },
            ) {
                Text(
                    text = item.symbol.orEmpty(),
                    fontSize = 260.sp,
                    color = guide,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.align(Alignment.Center),
                )
                Canvas(Modifier.fillMaxSize()) {
                    val width = 30.dp.toPx()
                    var previous: Offset? = null
                    for (point in strokes) {
                        if (point == null) {
                            previous = null
                            continue
                        }
                        val from = previous
                        if (from != null) {
                            drawLine(ink, from, point, strokeWidth = width, cap = StrokeCap.Round)
                        } else {
                            drawCircle(ink, radius = width / 2, center = point)
                        }
                        previous = point
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                OutlinedButton(
                    onClick = { strokes.clear() },
                    modifier = Modifier.weight(1f).height(64.dp),
                    shape = RoundedCornerShape(22.dp),
                ) {
                    Text(text = "🧽 " + content.text("clear"), style = MaterialTheme.typography.titleMedium)
                }
                Button(
                    onClick = {
                        feedback.cheer(soundOn)
                        feedback.say(item.spoken, voiceOn)
                        celebrate++
                        index = if (index < items.lastIndex) index + 1 else 0
                    },
                    modifier = Modifier.weight(1f).height(64.dp),
                    shape = RoundedCornerShape(22.dp),
                ) {
                    Text(text = "✅ " + content.text("next"), style = MaterialTheme.typography.titleMedium)
                }
            }
        }

        Text(
            text = item.name,
            style = MaterialTheme.typography.titleMedium,
            color = Color.White,
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(top = 80.dp, end = 24.dp)
                .background(ink, RoundedCornerShape(16.dp))
                .padding(horizontal = 12.dp, vertical = 6.dp),
        )

        Confetti(trigger = celebrate)
    }
}
