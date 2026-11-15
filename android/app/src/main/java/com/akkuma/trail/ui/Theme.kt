package com.akkuma.trail.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val Light = lightColorScheme(
    primary = Color(0xFF0F6E56), onPrimary = Color.White,
    primaryContainer = Color(0xFFD5F0E6), onPrimaryContainer = Color(0xFF05382B),
    secondary = Color(0xFF4A635B), secondaryContainer = Color(0xFFE3EEE9), onSecondaryContainer = Color(0xFF1B2B26),
    background = Color(0xFFF7F9F7), surface = Color(0xFFF7F9F7),
    surfaceVariant = Color(0xFFE6ECE8), onSurfaceVariant = Color(0xFF55615C),
    surfaceContainer = Color(0xFFEEF2EF), surfaceContainerLow = Color(0xFFFFFFFF),
    surfaceContainerHigh = Color(0xFFE8EDEA), surfaceContainerHighest = Color(0xFFE2E8E4),
    outlineVariant = Color(0xFFD5DCD8),
)

private val Dark = darkColorScheme(
    primary = Color(0xFF6FD3B4), onPrimary = Color(0xFF00382B),
    primaryContainer = Color(0xFF0C5140), onPrimaryContainer = Color(0xFFC6F1E2),
    secondary = Color(0xFFB1CCC2), secondaryContainer = Color(0xFF2B3B36), onSecondaryContainer = Color(0xFFD6E8E0),
    background = Color(0xFF101413), surface = Color(0xFF101413),
    surfaceVariant = Color(0xFF2A322F), onSurfaceVariant = Color(0xFFA9B5B0),
    surfaceContainer = Color(0xFF1A201E), surfaceContainerLow = Color(0xFF171C1A),
    surfaceContainerHigh = Color(0xFF232A27), surfaceContainerHighest = Color(0xFF2B3330),
    outlineVariant = Color(0xFF38423E),
)

/** Money coming to me / going from me. Tuned separately for light and dark backgrounds. */
object MoneyColors {
    val inLight = Color(0xFF12784F); val outLight = Color(0xFFB3352B)
    val inDark = Color(0xFF7BD8A9); val outDark = Color(0xFFFF9C91)
}

@Composable
fun moneyIn(): Color = if (isSystemInDarkTheme()) MoneyColors.inDark else MoneyColors.inLight

@Composable
fun moneyOut(): Color = if (isSystemInDarkTheme()) MoneyColors.outDark else MoneyColors.outLight

@Composable
fun TrailTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = if (isSystemInDarkTheme()) Dark else Light, content = content)
}
