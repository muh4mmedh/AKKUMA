package com.akkuma.trail.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.unit.dp

/** One accent per profile, so it is obvious at a glance which ledger is open. */
class Accent(
    val name: String,
    val light: Color, val lightContainer: Color, val onLightContainer: Color,
    val dark: Color, val darkContainer: Color, val onDark: Color,
)

val ACCENTS = listOf(
    Accent("Blue", Color(0xFF2563EB), Color(0xFFDCE8FF), Color(0xFF0B2A6B), Color(0xFF8AB4FF), Color(0xFF1E3A8A), Color(0xFF06215C)),
    Accent("Violet", Color(0xFF6D3FC4), Color(0xFFE9DDFB), Color(0xFF2A0F5E), Color(0xFFC8B3FF), Color(0xFF4A2A8C), Color(0xFF2B1466)),
    Accent("Teal", Color(0xFF0E7C86), Color(0xFFD3F1F3), Color(0xFF04363B), Color(0xFF6EDCE6), Color(0xFF0B4F56), Color(0xFF00363B)),
    Accent("Rose", Color(0xFFB4264F), Color(0xFFFBDCE5), Color(0xFF4A0A1E), Color(0xFFFFA9C0), Color(0xFF7A1836), Color(0xFF5C0F27)),
    Accent("Amber", Color(0xFFA9500B), Color(0xFFFCE6CE), Color(0xFF4A2300), Color(0xFFFFB870), Color(0xFF6B3A00), Color(0xFF472A00)),
    Accent("Slate", Color(0xFF475569), Color(0xFFE2E8F0), Color(0xFF1E293B), Color(0xFFB8C4D6), Color(0xFF334155), Color(0xFF1E293B)),
)

fun accent(index: Int): Accent = ACCENTS[index.mod(ACCENTS.size)]

/** Whether the app is drawing its dark look. Set by [TrailTheme] from the Appearance setting. */
val LocalDark = staticCompositionLocalOf { true }
private val LocalAccent = staticCompositionLocalOf { ACCENTS[0] }

@Composable
fun isDark(): Boolean = LocalDark.current

@Composable
fun accentColor(index: Int): Color = if (isDark()) accent(index).dark else accent(index).light

private fun light(a: Accent) = lightColorScheme(
    primary = a.light, onPrimary = Color.White,
    primaryContainer = a.lightContainer, onPrimaryContainer = a.onLightContainer,
    secondary = Color(0xFF4F5B78), secondaryContainer = a.lightContainer, onSecondaryContainer = a.onLightContainer,
    background = Color(0xFFEAF0FB), onBackground = Color(0xFF111827),
    surface = Color(0xFFEAF0FB), onSurface = Color(0xFF111827),
    surfaceVariant = Color(0x14203A7A), onSurfaceVariant = Color(0xFF525E7A),
    // Opaque tones for things that float above the page: dialogs, menus, sheets, the bottom bar.
    surfaceContainerLowest = Color(0xFFFFFFFF), surfaceContainerLow = Color(0xFFF7FAFF),
    surfaceContainer = Color(0xFFF7FAFF), surfaceContainerHigh = Color(0xFFF7FAFF),
    surfaceContainerHighest = Color(0xFFE3EAF8),
    outline = Color(0xFF8491AE), outlineVariant = Color(0x1F203A7A),
    error = Color(0xFFB3352B),
)

private fun dark(a: Accent) = darkColorScheme(
    primary = a.dark, onPrimary = a.onDark,
    primaryContainer = a.darkContainer, onPrimaryContainer = Color(0xFFEFF4FF),
    secondary = Color(0xFFB4C0DE), secondaryContainer = a.darkContainer, onSecondaryContainer = Color(0xFFEFF4FF),
    background = Color(0xFF070B18), onBackground = Color(0xFFE8EDFA),
    surface = Color(0xFF070B18), onSurface = Color(0xFFE8EDFA),
    surfaceVariant = Color(0x1FFFFFFF), onSurfaceVariant = Color(0xFFA6B0CC),
    surfaceContainerLowest = Color(0xFF0A0F20), surfaceContainerLow = Color(0xFF121934),
    surfaceContainer = Color(0xFF151C38), surfaceContainerHigh = Color(0xFF182040),
    surfaceContainerHighest = Color(0xFF1E2748),
    outline = Color(0xFF6F7B9C), outlineVariant = Color(0x1FFFFFFF),
    error = Color(0xFFFF8E8E),
)

@Composable
fun moneyIn(): Color = if (isDark()) Color(0xFF5EE0A0) else Color(0xFF0F7A4D)

@Composable
fun moneyOut(): Color = if (isDark()) Color(0xFFFF8E8E) else Color(0xFFB3352B)

/** Fill and edge of a frosted pane. The page behind is a smooth gradient, so no blur is needed to read as glass. */
@Composable
fun glassFill(): Color = if (isDark()) Color(0x14FFFFFF) else Color(0xA6FFFFFF)

@Composable
fun glassEdge(): Color = if (isDark()) Color(0x26FFFFFF) else Color(0xCCFFFFFF)

/** A frosted pane: translucent fill with a light edge. */
@Composable
fun Modifier.glass(shape: Shape): Modifier = clip(shape).background(glassFill()).border(1.dp, glassEdge(), shape)

/** The accent as a lit gradient, for the balance card. Text on it is white in both modes. */
@Composable
fun heroBrush(): Brush {
    val a = LocalAccent.current
    return Brush.linearGradient(listOf(lerp(a.light, Color.White, 0.12f), lerp(a.light, Color(0xFF050A1E), 0.38f)))
}

/** The page: a deep gradient with soft glows in the profile's accent, behind every screen. */
@Composable
private fun Backdrop(content: @Composable () -> Unit) {
    val a = LocalAccent.current
    val dark = isDark()
    Box(
        Modifier.fillMaxSize().drawBehind {
            val base = if (dark) listOf(Color(0xFF0A1128), Color(0xFF060914)) else listOf(Color(0xFFDDE8FB), Color(0xFFF3F6FC))
            drawRect(Brush.verticalGradient(base))
            fun glow(color: Color, alpha: Float, x: Float, y: Float, r: Float) = drawRect(
                Brush.radialGradient(
                    listOf(color.copy(alpha = alpha), Color.Transparent),
                    center = Offset(size.width * x, size.height * y), radius = size.width * r,
                ),
            )
            if (dark) {
                glow(a.light, 0.42f, 0.10f, 0.06f, 0.95f)
                glow(Color(0xFF22D3EE), 0.16f, 1.00f, 0.42f, 0.80f)
                glow(Color(0xFF6D5BFF), 0.20f, 0.15f, 0.98f, 0.90f)
            } else {
                glow(a.light, 0.26f, 0.10f, 0.04f, 0.95f)
                glow(Color(0xFF38BDF8), 0.20f, 1.00f, 0.45f, 0.80f)
                glow(Color(0xFF818CF8), 0.18f, 0.10f, 1.00f, 0.90f)
            }
        },
    ) { content() }
}

@Composable
fun TrailTheme(accentIndex: Int = 0, dark: Boolean = true, content: @Composable () -> Unit) {
    val a = accent(accentIndex)
    CompositionLocalProvider(LocalDark provides dark, LocalAccent provides a) {
        MaterialTheme(colorScheme = if (dark) dark(a) else light(a)) {
            // Screens are transparent over the backdrop, so nothing else sets the default text colour.
            CompositionLocalProvider(LocalContentColor provides MaterialTheme.colorScheme.onBackground) { Backdrop(content) }
        }
    }
}
