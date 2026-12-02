package com.kidsapp.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kidsapp.core.AppContent
import com.kidsapp.core.Category

/** Choose how to play with one topic: learn it, quiz on it, or trace it. */
@Composable
fun TopicScreen(
    content: AppContent,
    category: Category,
    palette: Pair<Color, Color>,
    stars: Int,
    onLearn: () -> Unit,
    onQuiz: () -> Unit,
    onTrace: (() -> Unit)?,
    onBack: () -> Unit,
) {
    Column(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        TopBar(title = category.title, backLabel = content.text("back"), onBack = onBack)

        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            BouncingPicture(text = category.emoji, fontSize = 72.sp)
            StarRow(stars = stars, size = 24.sp)
        }

        ModeCard(emoji = "📖", label = content.text("learn"), palette = palette, onClick = onLearn)
        ModeCard(emoji = "🎯", label = content.text("quiz"), palette = palette, onClick = onQuiz)
        if (onTrace != null) {
            ModeCard(emoji = "✏️", label = content.text("trace"), palette = palette, onClick = onTrace)
        }
    }
}

@Composable
private fun ModeCard(emoji: String, label: String, palette: Pair<Color, Color>, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 92.dp)
            .background(Brush.linearGradient(listOf(palette.first, palette.second)), RoundedCornerShape(26.dp))
            .bouncyClickable(onClick = onClick)
            .padding(horizontal = 22.dp, vertical = 18.dp)
            .semanticsLabel(label),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(text = emoji, fontSize = 40.sp)
        Spacer(Modifier.size(18.dp))
        Text(
            text = label,
            style = MaterialTheme.typography.headlineMedium,
            color = Color.White,
            textAlign = TextAlign.Start,
        )
    }
}
