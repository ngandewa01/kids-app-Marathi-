package com.kidsapp.app.ui

import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kidsapp.core.AppContent
import com.kidsapp.core.Category
import com.kidsapp.core.Progress

@Composable
fun HomeScreen(
    content: AppContent,
    progress: Progress,
    onTopic: (String) -> Unit,
    onSettings: () -> Unit,
) {
    val topicCount = content.categories.size
    val badge = progress.badge(topicCount)

    Column(modifier = Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(start = 20.dp, end = 8.dp, top = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = content.text("appName"),
                    style = MaterialTheme.typography.headlineMedium,
                    color = MaterialTheme.colorScheme.primary,
                )
                Text(
                    text = content.text("welcome"),
                    style = MaterialTheme.typography.bodyLarge,
                )
            }
            ScorePill(badgeIcon = badge.icon(), totalStars = progress.totalStars())
            IconButton(
                onClick = onSettings,
                modifier = Modifier.size(56.dp).semantics {
                    contentDescription = content.text("settings")
                },
            ) {
                Icon(
                    imageVector = Icons.Filled.Settings,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onBackground,
                )
            }
        }

        LazyVerticalGrid(
            columns = GridCells.Fixed(2),
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
            horizontalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            itemsIndexed(content.categories, key = { _, category -> category.id }) { index, category ->
                TopicTile(
                    index = index,
                    category = category,
                    stars = progress.starsFor(category.id),
                    onClick = { onTopic(category.id) },
                )
            }
        }
    }
}

@Composable
private fun ScorePill(badgeIcon: String, totalStars: Int) {
    Row(
        modifier = Modifier
            .padding(end = 4.dp)
            .background(Color.White, RoundedCornerShape(50))
            .padding(horizontal = 14.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(text = badgeIcon, fontSize = 20.sp)
        Spacer(Modifier.size(6.dp))
        Text(text = "⭐ $totalStars", fontSize = 18.sp, style = MaterialTheme.typography.titleMedium)
    }
}

@Composable
private fun TopicTile(index: Int, category: Category, stars: Int, onClick: () -> Unit) {
    // Tiles slide up and fade in one after another when the home screen first appears.
    var entered by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { entered = true }
    val delay = index * 70
    val fade by animateFloatAsState(
        targetValue = if (entered) 1f else 0f,
        animationSpec = tween(durationMillis = 450, delayMillis = delay),
        label = "fade",
    )
    val rise by animateDpAsState(
        targetValue = if (entered) 0.dp else 28.dp,
        animationSpec = tween(durationMillis = 450, delayMillis = delay),
        label = "rise",
    )
    val (top, bottom) = paletteFor(index)

    Column(
        modifier = Modifier
            .graphicsLayer { alpha = fade }
            .offset(y = rise)
            .heightIn(min = 170.dp)
            .background(Brush.linearGradient(listOf(top, bottom)), RoundedCornerShape(28.dp))
            .bouncyClickable(onClick = onClick)
            .padding(14.dp)
            .semanticsLabel(category.title),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        BouncingPicture(text = category.emoji, fontSize = 56.sp)
        Spacer(Modifier.size(8.dp))
        Text(
            text = category.title,
            style = MaterialTheme.typography.titleLarge,
            color = Color.White,
            textAlign = TextAlign.Center,
        )
        Spacer(Modifier.size(6.dp))
        StarRow(stars = stars, size = 18.sp)
    }
}
