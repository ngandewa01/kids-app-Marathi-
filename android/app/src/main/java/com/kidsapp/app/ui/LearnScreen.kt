package com.kidsapp.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kidsapp.app.audio.Feedback
import com.kidsapp.core.AppContent
import com.kidsapp.core.Category
import com.kidsapp.core.Item

/**
 * One topic as a grid of cards, the same layout as the web version: the letter (if any),
 * the picture, the word, and a listen hint. Tapping a card says it aloud and makes it wiggle
 * and sparkle.
 */
@Composable
fun LearnScreen(
    content: AppContent,
    category: Category,
    soundOn: Boolean,
    voiceOn: Boolean,
    feedback: Feedback,
    onBack: () -> Unit,
) {
    Column(modifier = Modifier.fillMaxSize()) {
        TopBar(title = category.title, backLabel = content.text("back"), onBack = onBack)

        LazyVerticalGrid(
            columns = GridCells.Fixed(2),
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
            horizontalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            itemsIndexed(category.items, key = { _, item -> item.id }) { _, item ->
                LearnCard(
                    item = item,
                    listenLabel = content.text("listen"),
                    onSpeak = {
                        feedback.pop(soundOn)
                        feedback.sayItem(item, voiceOn)
                    },
                )
            }
        }
    }
}

@Composable
private fun LearnCard(item: Item, listenLabel: String, onSpeak: () -> Unit) {
    var taps by remember(item.id) { mutableIntStateOf(0) }
    val symbol = item.symbol

    Box(modifier = Modifier.fillMaxWidth().heightIn(min = 200.dp)) {
        Card(
            modifier = Modifier
                .fillMaxSize()
                .bouncyClickable {
                    taps++
                    onSpeak()
                }
                .semanticsLabel(item.name),
            shape = RoundedCornerShape(28.dp),
            colors = CardDefaults.cardColors(containerColor = Color.White),
        ) {
            Column(
                modifier = Modifier.fillMaxSize().padding(14.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
            ) {
                val hasPicture = item.hasPicture
                if (hasPicture) {
                    if (symbol != null) {
                        Text(
                            text = symbol,
                            fontSize = 46.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = MaterialTheme.colorScheme.primary,
                        )
                    }
                    ItemPicture(
                        item = item,
                        emojiSize = 58.sp,
                        imageSize = 120.dp,
                        tap = taps,
                        modifier = Modifier.popIn(item.id).squash(taps).breathe().wiggle(taps),
                    )
                } else if (symbol != null) {
                    // No picture: the letter or digit itself is the big thing on the card.
                    Text(
                        text = symbol,
                        fontSize = 96.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.popIn(item.id).wiggle(taps),
                    )
                }
                Spacer(Modifier.size(6.dp))
                Text(
                    text = item.name,
                    style = MaterialTheme.typography.titleMedium,
                    textAlign = TextAlign.Center,
                )
                Text(
                    text = "🔊 $listenLabel",
                    style = MaterialTheme.typography.bodyLarge,
                    color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.6f),
                )
            }
        }
        // A few sparkles burst out on each tap.
        Confetti(trigger = taps, count = 16)
    }
}
