package com.akkuma.trail.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

/** One accent per profile, so it is obvious at a glance which ledger is open. */
class Accent(
    val name: String,
    val light: Color, val lightContainer: Color, val onLightContainer: Color,
    val dark: Color, val darkContainer: Color, val onDark: Color,
)

val ACCENTS = listOf(
    Accent("Green", Color(0xFF0F6E56), Color(0xFFD5F0E6), Color(0xFF05382B), Color(0xFF6FD3B4), Color(0xFF0C5140), Color(0xFF00382B)),
    Accent("Indigo", Color(0xFF3949AB), Color(0xFFDEE1FA), Color(0xFF141C5C), Color(0xFFB4BDFF), Color(0xFF2A3580), Color(0xFF0E1650)),
    Accent("Amber", Color(0xFFA9500B), Color(0xFFFCE6CE), Color(0xFF4A2300), Color(0xFFFFB870), Color(0xFF6B3A00), Color(0xFF472A00)),
    Accent("Rose", Color(0xFFB4264F), Color(0xFFFBDCE5), Color(0xFF4A0A1E), Color(0xFFFFB1C5), Color(0xFF7A1836), Color(0xFF5C0F27)),
    Accent("Violet", Color(0xFF6D3FC4), Color(0xFFE9DDFB), Color(0xFF2A0F5E), Color(0xFFD0BCFF), Color(0xFF4A2A8C), Color(0xFF371E73)),
    Accent("Slate", Color(0xFF475569), Color(0xFFE2E8F0), Color(0xFF1E293B), Color(0xFFB8C4D6), Color(0xFF334155), Color(0xFF1E293B)),
)

fun accent(index: Int): Accent = ACCENTS[index.mod(ACCENTS.size)]

@Composable
fun accentColor(index: Int): Color = if (isSystemInDarkTheme()) accent(index).dark else accent(index).light

private fun light(a: Accent) = lightColorScheme(
    primary = a.light, onPrimary = Color.White,
    primaryContainer = a.lightContainer, onPrimaryContainer = a.onLightContainer,
    secondary = Color(0xFF55615C), secondaryContainer = a.lightContainer, onSecondaryContainer = a.onLightContainer,
    background = Color(0xFFF1F3F2), onBackground = Color(0xFF171C1B),
    surface = Color(0xFFF1F3F2), onSurface = Color(0xFF171C1B),
    surfaceVariant = Color(0xFFE7EAE9), onSurfaceVariant = Color(0xFF5A6462),
    surfaceContainerLowest = Color(0xFFFFFFFF), surfaceContainerLow = Color(0xFFFFFFFF),
    surfaceContainer = Color(0xFFFFFFFF), surfaceContainerHigh = Color(0xFFFFFFFF),
    surfaceContainerHighest = Color(0xFFECEFEE),
    outline = Color(0xFF8A9491), outlineVariant = Color(0xFFE6E9E8),
    error = Color(0xFFB3352B),
)

private fun dark(a: Accent) = darkColorScheme(
    primary = a.dark, onPrimary = a.onDark,
    primaryContainer = a.darkContainer, onPrimaryContainer = Color(0xFFF1F4F3),
    secondary = Color(0xFFB7C2BE), secondaryContainer = a.darkContainer, onSecondaryContainer = Color(0xFFF1F4F3),
    background = Color(0xFF0F1211), onBackground = Color(0xFFE6E9E8),
    surface = Color(0xFF0F1211), onSurface = Color(0xFFE6E9E8),
    surfaceVariant = Color(0xFF29302E), onSurfaceVariant = Color(0xFFA4AFAC),
    surfaceContainerLowest = Color(0xFF0B0D0D), surfaceContainerLow = Color(0xFF181C1B),
    surfaceContainer = Color(0xFF181C1B), surfaceContainerHigh = Color(0xFF1F2423),
    surfaceContainerHighest = Color(0xFF282E2C),
    outline = Color(0xFF75807D), outlineVariant = Color(0xFF2E3533),
    error = Color(0xFFFF9C91),
)

@Composable
fun moneyIn(): Color = if (isSystemInDarkTheme()) Color(0xFF7BD8A9) else Color(0xFF12784F)

@Composable
fun moneyOut(): Color = if (isSystemInDarkTheme()) Color(0xFFFF9C91) else Color(0xFFB3352B)

@Composable
fun TrailTheme(accentIndex: Int = 0, content: @Composable () -> Unit) {
    val a = accent(accentIndex)
    MaterialTheme(colorScheme = if (isSystemInDarkTheme()) dark(a) else light(a), content = content)
}
