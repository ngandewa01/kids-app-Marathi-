package com.kidsapp.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kidsapp.core.AppContent

/** Grown-up controls. Progress is reset with a long press so a child cannot do it by accident. */
@Composable
fun SettingsScreen(
    content: AppContent,
    soundOn: Boolean,
    voiceOn: Boolean,
    onSound: (Boolean) -> Unit,
    onVoice: (Boolean) -> Unit,
    onReset: () -> Unit,
    onBack: () -> Unit,
) {
    Column(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        TopBar(title = content.text("settings"), backLabel = content.text("back"), onBack = onBack)

        SettingRow(emoji = "🔊", label = content.text("sound"), checked = soundOn, onChange = onSound)
        SettingRow(emoji = "🗣️", label = content.text("voice"), checked = voiceOn, onChange = onVoice)

        Spacer(Modifier.size(24.dp))

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFFFFEBEE), RoundedCornerShape(24.dp))
                .pointerInput(Unit) {
                    detectTapGestures(onLongPress = { onReset() })
                }
                .padding(20.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = "🔄 " + content.text("holdToReset"),
                style = MaterialTheme.typography.bodyLarge,
                color = Color(0xFFC62828),
                textAlign = TextAlign.Center,
            )
        }
    }
}

@Composable
private fun SettingRow(emoji: String, label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(Color.White, RoundedCornerShape(24.dp))
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(text = emoji, fontSize = 32.sp)
        Spacer(Modifier.size(16.dp))
        Text(
            text = label,
            style = MaterialTheme.typography.titleMedium,
            modifier = Modifier.weight(1f),
        )
        Switch(checked = checked, onCheckedChange = onChange)
    }
}
