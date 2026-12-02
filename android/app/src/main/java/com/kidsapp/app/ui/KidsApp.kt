package com.kidsapp.app.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.kidsapp.app.AppViewModel
import com.kidsapp.app.BuildConfig
import com.kidsapp.app.Route

/** Root of the app: picks the screen for the current route and wires actions to the ViewModel. */
@Composable
fun KidsApp(vm: AppViewModel = viewModel()) {
    val content = vm.content
    val route by vm.route.collectAsStateWithLifecycle()
    val progress by vm.progress.collectAsStateWithLifecycle()
    val soundOn by vm.soundOn.collectAsStateWithLifecycle()
    val voiceOn by vm.voiceOn.collectAsStateWithLifecycle()
    val brand = Color(android.graphics.Color.parseColor(BuildConfig.THEME_COLOR))

    KidsTheme(brand = brand) {
        BackHandler(enabled = route != Route.Home) { vm.back() }

        Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
            AnimatedContent(
                targetState = route,
                transitionSpec = {
                    (fadeIn(tween(250)) + slideInHorizontally(tween(300)) { it / 6 }) togetherWith
                        (fadeOut(tween(200)) + slideOutHorizontally(tween(300)) { -it / 6 })
                },
                label = "route",
            ) { current ->
                val back: () -> Unit = { vm.back() }
                when (current) {
                    Route.Home -> HomeScreen(
                        content = content,
                        progress = progress,
                        onTopic = { id -> vm.navigate(Route.Topic(id)) },
                        onSettings = { vm.navigate(Route.Settings) },
                    )

                    Route.Settings -> SettingsScreen(
                        content = content,
                        soundOn = soundOn,
                        voiceOn = voiceOn,
                        onSound = vm::setSound,
                        onVoice = vm::setVoice,
                        onReset = vm::resetProgress,
                        onBack = back,
                    )

                    is Route.Topic -> content.category(current.categoryId)?.let { category ->
                        // Trace is offered only for topics with letters or digits.
                        val traceable = category.items.any { it.isTraceable }
                        val openTrace: (() -> Unit)? = if (traceable) {
                            { vm.navigate(Route.Trace(category.id)) }
                        } else {
                            null
                        }
                        TopicScreen(
                            content = content,
                            category = category,
                            palette = paletteFor(content.categories.indexOf(category)),
                            stars = progress.starsFor(category.id),
                            onLearn = { vm.navigate(Route.Learn(category.id)) },
                            onQuiz = { vm.navigate(Route.Quiz(category.id)) },
                            onTrace = openTrace,
                            onBack = back,
                        )
                    }

                    is Route.Learn -> content.category(current.categoryId)?.let { category ->
                        LearnScreen(
                            content = content,
                            category = category,
                            soundOn = soundOn,
                            voiceOn = voiceOn,
                            feedback = vm.feedback,
                            onBack = back,
                        )
                    }

                    is Route.Quiz -> content.category(current.categoryId)?.let { category ->
                        QuizScreen(
                            content = content,
                            category = category,
                            soundOn = soundOn,
                            voiceOn = voiceOn,
                            feedback = vm.feedback,
                            onFinished = { stars -> vm.recordStars(category.id, stars) },
                            onBack = back,
                        )
                    }

                    is Route.Trace -> content.category(current.categoryId)?.let { category ->
                        TraceScreen(
                            content = content,
                            category = category,
                            soundOn = soundOn,
                            voiceOn = voiceOn,
                            feedback = vm.feedback,
                            onBack = back,
                        )
                    }
                }
            }
        }
    }
}
