package com.kidsapp.app.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

/** Two-tone gradients for topic tiles and mode cards. Cycled so neighbouring tiles differ. */
val KidPalettes: List<Pair<Color, Color>> = listOf(
    Color(0xFFFF8A65) to Color(0xFFFFB74D), // orange
    Color(0xFF42A5F5) to Color(0xFF1E88E5), // blue
    Color(0xFF66BB6A) to Color(0xFF43A047), // green
    Color(0xFFAB47BC) to Color(0xFF8E24AA), // purple
    Color(0xFFEF5350) to Color(0xFFE53935), // red
    Color(0xFF26C6DA) to Color(0xFF00ACC1), // cyan
    Color(0xFFFFCA28) to Color(0xFFFFA000), // amber
    Color(0xFFEC407A) to Color(0xFFD81B60), // pink
)

fun paletteFor(index: Int): Pair<Color, Color> = KidPalettes[index.mod(KidPalettes.size)]

/** Large, rounded, high-contrast type. Little readers need big targets and big text. */
private val KidsTypography = Typography(
    headlineMedium = TextStyle(fontWeight = FontWeight.ExtraBold, fontSize = 30.sp, lineHeight = 36.sp),
    titleLarge = TextStyle(fontWeight = FontWeight.Bold, fontSize = 24.sp, lineHeight = 30.sp),
    titleMedium = TextStyle(fontWeight = FontWeight.Bold, fontSize = 20.sp, lineHeight = 26.sp),
    bodyLarge = TextStyle(fontSize = 18.sp, lineHeight = 24.sp),
    labelLarge = TextStyle(fontWeight = FontWeight.Bold, fontSize = 20.sp),
)

@Composable
fun KidsTheme(brand: Color, content: @Composable () -> Unit) {
    val scheme = lightColorScheme(
        primary = brand,
        onPrimary = Color.White,
        secondary = Color(0xFF26A69A),
        background = Color(0xFFFFFBF2),
        onBackground = Color(0xFF2B2118),
        surface = Color.White,
        onSurface = Color(0xFF2B2118),
        surfaceVariant = Color(0xFFFFF3E0),
    )
    MaterialTheme(colorScheme = scheme, typography = KidsTypography, content = content)
}
