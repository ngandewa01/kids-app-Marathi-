package com.kidsapp.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kidsapp.app.audio.Feedback
import com.kidsapp.core.AppContent
import com.kidsapp.core.Category
import kotlin.math.absoluteValue

/** Swipe through the items of one topic. Each card says its name aloud when it settles. */
@Composable
fun LearnScreen(
    content: AppContent,
    category: Category,
    voiceOn: Boolean,
    feedback: Feedback,
    onBack: () -> Unit,
) {
    val pagerState = rememberPagerState(pageCount = { category.items.size })

    LaunchedEffect(pagerState.settledPage) {
        feedback.say(category.items[pagerState.settledPage].name, voiceOn)
    }

    Column(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        TopBar(title = category.title, backLabel = content.text("back"), onBack = onBack)

        HorizontalPager(
            state = pagerState,
            modifier = Modifier.weight(1f).fillMaxWidth(),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 36.dp),
            pageSpacing = 16.dp,
        ) { page ->
            val item = category.items[page]
            // Cards shrink as they move away from the centre, which gives a sense of depth.
            val distance = ((pagerState.currentPage - page) + pagerState.currentPageOffsetFraction).absoluteValue
            val scale = 1f - 0.12f * distance.coerceIn(0f, 1f)

            Card(
                modifier = Modifier
                    .fillMaxSize()
                    .graphicsLayer {
                        scaleX = scale
                        scaleY = scale
                    }
                    .bouncyClickable { feedback.say(item.name, voiceOn) }
                    .semanticsLabel(item.name),
                shape = RoundedCornerShape(36.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
            ) {
                Column(
                    modifier = Modifier.fillMaxSize().padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center,
                ) {
                    val symbol = item.symbol
                    if (symbol != null && item.emoji != null) {
                        Text(
                            text = symbol,
                            fontSize = 64.sp,
                            fontWeight = androidx.compose.ui.text.font.FontWeight.ExtraBold,
                            color = MaterialTheme.colorScheme.primary,
                        )
                    }
                    BouncingPicture(text = item.picture, fontSize = 120.sp)
                    Spacer(Modifier.size(12.dp))
                    Text(
                        text = item.name,
                        style = MaterialTheme.typography.headlineMedium,
                        textAlign = TextAlign.Center,
                    )
                    Spacer(Modifier.size(8.dp))
                    Text(
                        text = "🔊 " + content.text("listen"),
                        style = MaterialTheme.typography.bodyLarge,
                        color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.6f),
                    )
                }
            }
        }

        PageDots(count = category.items.size, current = pagerState.currentPage)
        Spacer(Modifier.size(8.dp))
    }
}

@Composable
private fun PageDots(count: Int, current: Int) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        // Show dots only for short topics; long ones would crowd the screen.
        if (count <= 12) {
            repeat(count) { i ->
                val selected = i == current
                Spacer(
                    Modifier
                        .padding(horizontal = 4.dp)
                        .size(if (selected) 14.dp else 9.dp)
                        .background(
                            if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.primary.copy(alpha = 0.25f),
                            CircleShape,
                        ),
                )
            }
        }
    }
}
