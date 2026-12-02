package com.kidsapp.app.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.keyframes
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kidsapp.app.audio.Feedback
import com.kidsapp.core.AnswerResult
import com.kidsapp.core.AppContent
import com.kidsapp.core.Category
import com.kidsapp.core.Item
import com.kidsapp.core.QuizSession
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private val CorrectGreen = Color(0xFF43A047)
private val EliminatedGrey = Color(0xFFBDBDBD)

/**
 * A quiz round. Wrong taps are gentle: the option fades and the child tries again.
 * A correct tap celebrates, then the next question appears by itself.
 */
@Composable
fun QuizScreen(
    content: AppContent,
    category: Category,
    soundOn: Boolean,
    voiceOn: Boolean,
    feedback: Feedback,
    onFinished: (stars: Int) -> Unit,
    onBack: () -> Unit,
) {
    var round by rememberSaveable { mutableIntStateOf(0) }
    val session = remember(category.id, round) { QuizSession(category) }
    // Bumped after every change so the screen redraws; QuizSession itself is plain Kotlin.
    var revision by remember(category.id, round) { mutableIntStateOf(0) }
    var celebrate by remember { mutableIntStateOf(0) }
    var finished by remember(category.id, round) { mutableStateOf(false) }
    val shake = remember { Animatable(0f) }
    val scope = rememberCoroutineScope()

    // Read so that this composable depends on the revision counter.
    @Suppress("UNUSED_VARIABLE")
    val seen = revision
    val question = session.current

    fun choose(option: Item) {
        when (session.answer(option)) {
            AnswerResult.CORRECT -> {
                val target = session.current?.target
                feedback.jingle(soundOn)
                if (target != null) feedback.sayItem(target, voiceOn)
                celebrate++
                revision++
                scope.launch {
                    delay(1300)
                    session.next()
                    if (session.isFinished) {
                        finished = true
                        feedback.fanfare(soundOn)
                        onFinished(session.stars())
                    }
                    revision++
                }
            }
            AnswerResult.WRONG -> {
                feedback.oops(soundOn)
                revision++
                scope.launch {
                    shake.animateTo(
                        0f,
                        keyframes {
                            durationMillis = 380
                            0f at 0
                            -18f at 60
                            18f at 130
                            -12f at 200
                            12f at 270
                            0f at 380
                        },
                    )
                }
            }
            AnswerResult.IGNORED -> Unit
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier.fillMaxSize().padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            TopBar(title = category.title, backLabel = content.text("back"), onBack = onBack)

            if (finished) {
                ResultPane(
                    content = content,
                    stars = session.stars(),
                    correct = session.correctFirstTry,
                    total = session.total,
                    onAgain = { round++ },
                    onHome = onBack,
                )
            } else if (question != null) {
                val progress = session.index.toFloat() / session.total.coerceAtLeast(1)
                LinearProgressIndicator(
                    progress = { progress },
                    modifier = Modifier.fillMaxWidth().height(10.dp),
                    color = MaterialTheme.colorScheme.primary,
                    trackColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.2f),
                )
                Text(
                    text = "${session.index + 1} / ${session.total}   ·   ⭐ ${session.correctFirstTry}",
                    style = MaterialTheme.typography.titleMedium,
                    modifier = Modifier.fillMaxWidth(),
                    textAlign = TextAlign.Center,
                )
                Text(
                    text = content.text("whichIsIt"),
                    style = MaterialTheme.typography.headlineMedium,
                    modifier = Modifier.fillMaxWidth(),
                    textAlign = TextAlign.Center,
                )

                AnimatedContent(targetState = question, label = "prompt") { q ->
                    PromptCard(
                        item = q.target,
                        listenLabel = "🔊 " + content.text("listen"),
                        onListen = { feedback.sayItem(q.target, voiceOn) },
                        spin = celebrate,
                    )
                }

                Column(
                    modifier = Modifier.fillMaxWidth().graphicsLayer { translationX = shake.value },
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    question.options.forEachIndexed { i, option ->
                        val isAnswer = option.id == question.target.id
                        val eliminated = session.isEliminated(option)
                        val solved = session.solved
                        val container = when {
                            solved && isAnswer -> CorrectGreen
                            eliminated -> EliminatedGrey
                            else -> paletteFor(i).first
                        }
                        Button(
                            onClick = { choose(option) },
                            enabled = !eliminated && !solved,
                            modifier = Modifier.fillMaxWidth().height(72.dp),
                            shape = RoundedCornerShape(24.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = container,
                                disabledContainerColor = container,
                                disabledContentColor = Color.White,
                            ),
                        ) {
                            Text(
                                text = option.name,
                                style = MaterialTheme.typography.titleLarge,
                                color = Color.White,
                            )
                        }
                    }
                }

                // Feedback line under the options: praise when solved, encouragement after a wrong tap.
                val anyWrong = question.options.any { session.isEliminated(it) }
                Text(
                    text = when {
                        session.solved -> content.text("correct")
                        anyWrong -> content.text("tryAgain")
                        else -> ""
                    },
                    style = MaterialTheme.typography.titleLarge,
                    color = if (session.solved) CorrectGreen else MaterialTheme.colorScheme.onSurface.copy(alpha = 0.7f),
                    modifier = Modifier.fillMaxWidth(),
                    textAlign = TextAlign.Center,
                )
            }
        }

        Confetti(trigger = celebrate)
    }
}

@Composable
private fun PromptCard(item: Item, listenLabel: String, onListen: () -> Unit, spin: Int) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .height(190.dp)
            .bouncyClickable(onClick = onListen)
            .semanticsLabel(listenLabel),
        shape = RoundedCornerShape(32.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White),
    ) {
        Column(
            modifier = Modifier.fillMaxSize(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            if (item.hasPicture) {
                ItemPicture(item = item, emojiSize = 92.sp, imageSize = 170.dp, modifier = Modifier.spinOn(spin))
            } else {
                BouncingPicture(text = item.picture, fontSize = 110.sp, modifier = Modifier.spinOn(spin))
            }
        }
    }
}

@Composable
private fun ResultPane(
    content: AppContent,
    stars: Int,
    correct: Int,
    total: Int,
    onAgain: () -> Unit,
    onHome: () -> Unit,
) {
    Column(
        modifier = Modifier.fillMaxSize().padding(top = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        BouncingPicture(text = "🏆", fontSize = 96.sp, modifier = Modifier.popIn(Unit))
        Text(
            text = content.text("finished"),
            style = MaterialTheme.typography.headlineMedium,
            textAlign = TextAlign.Center,
        )
        StarsReveal(stars = stars, size = 56.sp)
        Text(
            text = "${content.text("score")}: $correct / $total",
            style = MaterialTheme.typography.titleLarge,
        )
        Spacer(Modifier.size(8.dp))
        Button(
            onClick = onAgain,
            modifier = Modifier.fillMaxWidth().height(68.dp),
            shape = RoundedCornerShape(24.dp),
        ) {
            Text(text = "🔁 " + content.text("playAgain"), style = MaterialTheme.typography.titleLarge)
        }
        OutlinedButton(
            onClick = onHome,
            modifier = Modifier.fillMaxWidth().height(68.dp),
            shape = RoundedCornerShape(24.dp),
        ) {
            Text(text = "🏠 " + content.text("home"), style = MaterialTheme.typography.titleLarge)
        }
    }
}
