package com.example.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

private val ColorSurfaceLow = Color(0xFF15171A)

private val ShreyasDarkColorScheme = darkColorScheme(
    primary = SquadGold,
    onPrimary = SquadOnGold,
    primaryContainer = SquadGoldMuted,
    onPrimaryContainer = SquadGold,
    secondary = SquadWhite,
    onSecondary = SquadCharcoal,
    secondaryContainer = SquadSurfaceElevated,
    onSecondaryContainer = SquadWhite,
    tertiary = SquadInfo,
    onTertiary = SquadCharcoal,
    tertiaryContainer = SquadInfoContainer,
    onTertiaryContainer = SquadInfo,
    background = SquadCharcoal,
    onBackground = SquadWhite,
    surface = SquadSurface,
    onSurface = SquadWhite,
    surfaceVariant = SquadSurfaceElevated,
    onSurfaceVariant = SquadTextSecondary,
    surfaceContainerLowest = SquadCharcoal,
    surfaceContainerLow = ColorSurfaceLow,
    surfaceContainer = SquadSurface,
    surfaceContainerHigh = SquadSurfaceElevated,
    surfaceContainerHighest = SquadSurfaceHigh,
    outline = SquadOutline,
    outlineVariant = SquadOutlineSubtle,
    error = SquadError,
    onError = SquadCharcoal,
    errorContainer = SquadErrorContainer,
    onErrorContainer = SquadError
)

val SquadShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(18.dp),
    large = RoundedCornerShape(24.dp),
    extraLarge = RoundedCornerShape(32.dp)
)

@Composable
fun ShreyasSquadTheme(
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = ShreyasDarkColorScheme,
        typography = SquadTypography,
        shapes = SquadShapes,
        content = content
    )
}
