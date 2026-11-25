package com.akkuma.chat.ui.theme

import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.akkuma.chat.data.ThemeMode

val Violet = Color(0xFF6D4AFF)
val Teal = Color(0xFF1FB6C8)

private val LightColors = lightColorScheme(
    primary = Violet,
    onPrimary = Color.White,
    primaryContainer = Color(0xFFE6DEFF),
    onPrimaryContainer = Color(0xFF21005E),
    secondary = Teal,
    secondaryContainer = Color(0xFFCDF3F8),
    onSecondaryContainer = Color(0xFF00363D),
    background = Color(0xFFF7F5FB),
    surface = Color(0xFFF7F5FB),
    surfaceContainer = Color(0xFFEFECF5),
    surfaceContainerHigh = Color(0xFFE9E6F0),
    surfaceContainerLow = Color(0xFFF3F0F8),
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFFC9BCFF),
    onPrimary = Color(0xFF34138F),
    primaryContainer = Color(0xFF4C2EC9),
    onPrimaryContainer = Color(0xFFE6DEFF),
    secondary = Color(0xFF7FD8E4),
    secondaryContainer = Color(0xFF004F58),
    onSecondaryContainer = Color(0xFFCDF3F8),
    background = Color(0xFF101014),
    surface = Color(0xFF101014),
    surfaceContainer = Color(0xFF1B1A21),
    surfaceContainerHigh = Color(0xFF25242C),
    surfaceContainerLow = Color(0xFF16151B),
)

private val AppTypography = Typography().let { t ->
    t.copy(
        bodyLarge = t.bodyLarge.copy(fontSize = 16.sp, lineHeight = 24.sp),
        titleLarge = TextStyle(fontWeight = FontWeight.SemiBold, fontSize = 20.sp, lineHeight = 26.sp),
    )
}

@Composable
fun AkkumaTheme(mode: ThemeMode, dynamicColor: Boolean, content: @Composable () -> Unit) {
    val dark = when (mode) {
        ThemeMode.SYSTEM -> isSystemInDarkTheme()
        ThemeMode.LIGHT -> false
        ThemeMode.DARK -> true
    }
    val ctx = LocalContext.current
    val colors = when {
        dynamicColor && Build.VERSION.SDK_INT >= 31 -> if (dark) dynamicDarkColorScheme(ctx) else dynamicLightColorScheme(ctx)
        dark -> DarkColors
        else -> LightColors
    }
    MaterialTheme(colorScheme = colors, typography = AppTypography, content = content)
}
