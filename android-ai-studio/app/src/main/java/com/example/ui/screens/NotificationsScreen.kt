package com.example.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.automirrored.rounded.OpenInNew
import androidx.compose.material.icons.automirrored.rounded.Undo
import androidx.compose.material.icons.rounded.AccountBalance
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DeleteSweep
import androidx.compose.material.icons.rounded.DoneAll
import androidx.compose.material.icons.rounded.DynamicFeed
import androidx.compose.material.icons.rounded.EventAvailable
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.NotificationsNone
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.SupportAgent
import androidx.compose.material.icons.rounded.SystemUpdate
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.zIndex
import coil.compose.AsyncImage
import com.example.R
import com.example.data.model.AdminAnnouncement
import com.example.data.model.NotificationItem
import com.example.data.model.SquadSettings
import com.example.ui.state.ShreyasUiState
import com.example.ui.theme.MonoFontFamily
import com.example.ui.theme.SquadCelebration
import com.example.ui.theme.SquadCelebrationContainer
import com.example.ui.theme.SquadCharcoal
import com.example.ui.theme.SquadError
import com.example.ui.theme.SquadErrorContainer
import com.example.ui.theme.SquadGold
import com.example.ui.theme.SquadGoldMuted
import com.example.ui.theme.SquadInfo
import com.example.ui.theme.SquadInfoContainer
import com.example.ui.theme.SquadOnGold
import com.example.ui.theme.SquadOutline
import com.example.ui.theme.SquadOutlineSubtle
import com.example.ui.theme.SquadSuccess
import com.example.ui.theme.SquadSuccessContainer
import com.example.ui.theme.SquadSurface
import com.example.ui.theme.SquadSurfaceElevated
import com.example.ui.theme.SquadSurfaceHigh
import com.example.ui.theme.SquadTextMuted
import com.example.ui.theme.SquadTextSecondary
import com.example.ui.theme.SquadWhite
import com.example.util.ClearedNotificationEntry
import com.example.util.DataUriHelper
import com.example.util.LocalReducedMotion
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlinx.coroutines.launch

private data class NotificationCategoryStyle(
    val icon: ImageVector,
    val accent: Color,
    val container: Color,
    val label: String
)

private fun notificationCategoryStyle(route: String): NotificationCategoryStyle {
    return when (route.trim().lowercase()) {
        "payslips" -> NotificationCategoryStyle(Icons.Rounded.ReceiptLong, SquadGold, SquadGoldMuted, "Payroll")
        "leave" -> NotificationCategoryStyle(Icons.Rounded.EventAvailable, SquadSuccess, SquadSuccessContainer, "Leave")
        "bank", "reimbursements", "reimbursement" -> NotificationCategoryStyle(Icons.Rounded.AccountBalance, SquadInfo, SquadInfoContainer, "Finance")
        "requests", "hr-requests" -> NotificationCategoryStyle(Icons.Rounded.SupportAgent, SquadInfo, SquadInfoContainer, "HR Request")
        "feed", "post", "posts" -> NotificationCategoryStyle(Icons.Rounded.DynamicFeed, SquadGold, SquadGoldMuted, "Feed")
        "directory", "people", "profile" -> NotificationCategoryStyle(Icons.Rounded.Groups, SquadCelebration, SquadCelebrationContainer, "Squad")
        "announcement" -> NotificationCategoryStyle(Icons.Rounded.Campaign, SquadGold, SquadGoldMuted, "Announcement")
        else -> NotificationCategoryStyle(Icons.Rounded.Notifications, SquadTextSecondary, SquadSurfaceHigh, "Update")
    }
}

private fun formatNotificationBadgeTime(raw: String): String {
    val trimmed = raw.trim()
    if (trimmed.isBlank()) return "Recent"
    val timeMatch = Regex("(\\d{2}:\\d{2})").find(trimmed)
    val datePart = trimmed.take(10)
    if (datePart.length == 10 && datePart[4] == '-' && datePart[7] == '-') {
        val monthDay = try {
            val inFmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
            val outFmt = SimpleDateFormat("MMM d", Locale.US)
            inFmt.parse(datePart)?.let { outFmt.format(it) } ?: datePart
        } catch (_: Exception) {
            datePart
        }
        return if (timeMatch != null) "$monthDay • ${timeMatch.groupValues[1]}" else monthDay
    }
    return trimmed.take(16)
}

private fun formatClearedRelativeTime(millis: Long): String {
    if (millis <= 0L) return "Cleared"
    val diffSec = ((System.currentTimeMillis() - millis) / 1000L).coerceAtLeast(0L)
    return when {
        diffSec < 60L -> "Just now"
        diffSec < 3600L -> "${diffSec / 60L}m ago"
        diffSec < 86400L -> "${diffSec / 3600L}h ago"
        else -> SimpleDateFormat("MMM d, HH:mm", Locale.US).format(Date(millis))
    }
}

private fun formatHeaderDayLabel(): String {
    return SimpleDateFormat("EEEE d", Locale.US).format(Date())
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NotificationsScreen(
    uiState: ShreyasUiState,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onMarkRead: (String) -> Unit,
    onMarkAllRead: () -> Unit,
    onClearToHistory: (NotificationItem) -> Unit,
    onRestoreFromHistory: (String) -> Unit,
    onClearHistory: () -> Unit,
    onNavigateTarget: (String, String) -> Unit,
    onOpenExternalLink: (String) -> Unit
) {
    val activeNotifications = uiState.activeNotifications
    val clearedHistory = uiState.serverHistory
    val announcements = uiState.activeAnnouncements
    val reducedMotion = LocalReducedMotion.current
    val haptic = LocalHapticFeedback.current

    var promotedId by remember { mutableStateOf<String?>(null) }
    var previewPopup by remember { mutableStateOf<AdminAnnouncement?>(null) }
    var showAnnouncementsSheet by remember { mutableStateOf(false) }
    var showHistorySheet by remember { mutableStateOf(false) }

    val orderedNotifications = remember(activeNotifications, promotedId) {
        val target = promotedId
        if (target == null) {
            activeNotifications
        } else {
            val idx = activeNotifications.indexOfFirst { it.id == target }
            if (idx <= 0) activeNotifications
            else listOf(activeNotifications[idx]) + activeNotifications.filterIndexed { i, _ -> i != idx }
        }
    }

    LaunchedEffect(activeNotifications) {
        if (promotedId != null && activeNotifications.none { it.id == promotedId }) {
            promotedId = null
        }
    }

    fun openNotificationTarget(notif: NotificationItem) {
        if (!notif.read) {
            onMarkRead(notif.id)
        }
        if (notif.route.equals("announcement", ignoreCase = true)) {
            previewPopup = AdminAnnouncement(
                id = notif.id,
                kind = "popup",
                title = notif.title,
                text = notif.text,
                image = notif.image,
                link = notif.link,
                route = notif.route
            )
        } else if (notif.route.isNotBlank()) {
            onNavigateTarget(notif.route, notif.targetId)
        } else if (notif.link.isNotBlank()) {
            onOpenExternalLink(notif.link)
        } else {
            previewPopup = AdminAnnouncement(
                id = notif.id,
                kind = "popup",
                title = notif.title.ifBlank { "Notification" },
                text = notif.text.ifBlank { "No additional details available for this update." },
                image = notif.image,
                link = notif.link,
                route = notif.route
            )
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(SquadCharcoal)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding(),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Top bar matching stacked card deck reference layout in native dark palette
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .widthIn(max = 560.dp)
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Surface(
                    shape = CircleShape,
                    color = SquadSurface,
                    border = BorderStroke(1.dp, SquadOutlineSubtle),
                    modifier = Modifier.size(48.dp)
                ) {
                    IconButton(
                        onClick = onBack,
                        modifier = Modifier.testTag("notifications_back_button")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                            contentDescription = stringResource(R.string.cd_back),
                            tint = SquadWhite,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }

                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = SquadSurface,
                    border = BorderStroke(1.dp, SquadOutlineSubtle),
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(horizontal = 16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center
                    ) {
                        Text(
                            text = formatHeaderDayLabel(),
                            style = MaterialTheme.typography.titleSmall,
                            color = SquadWhite,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        if (uiState.unreadNotificationsCount > 0) {
                            Spacer(Modifier.width(8.dp))
                            Box(
                                modifier = Modifier
                                    .size(7.dp)
                                    .clip(CircleShape)
                                    .background(SquadGold)
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(
                                text = "${uiState.unreadNotificationsCount} new",
                                style = MaterialTheme.typography.labelSmall,
                                color = SquadGold,
                                maxLines = 1
                            )
                        }
                    }
                }

                Surface(
                    shape = CircleShape,
                    color = SquadSurface,
                    border = BorderStroke(
                        1.dp,
                        if (uiState.unreadNotificationsCount > 0) SquadGold.copy(alpha = 0.45f) else SquadOutlineSubtle
                    ),
                    modifier = Modifier.size(48.dp)
                ) {
                    if (uiState.unreadNotificationsCount > 0) {
                        IconButton(
                            onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                onMarkAllRead()
                            },
                            enabled = !uiState.isSubmittingAction,
                            modifier = Modifier.testTag("notifications_mark_all_read")
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.DoneAll,
                                contentDescription = "Mark all read",
                                tint = SquadGold,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                    } else {
                        IconButton(
                            onClick = onRefresh,
                            enabled = !uiState.isSquadLoading,
                            modifier = Modifier.testTag("notifications_refresh_button")
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Refresh,
                                contentDescription = "Refresh notifications",
                                tint = SquadTextSecondary,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                    }
                }
            }

            // Optional announcements pill (kept separate from clearable server notifications)
            if (announcements.isNotEmpty()) {
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = SquadSurfaceElevated,
                    border = BorderStroke(1.dp, SquadGold.copy(alpha = 0.42f)),
                    modifier = Modifier
                        .padding(horizontal = 20.dp)
                        .heightIn(min = 48.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .clickable {
                            if (announcements.size == 1) {
                                previewPopup = announcements.first()
                            } else {
                                showAnnouncementsSheet = true
                            }
                        }
                        .testTag("notifications_announcements_pill")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Campaign,
                            contentDescription = null,
                            tint = SquadGold,
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = if (announcements.size == 1) {
                                announcements.first().title.ifBlank { "1 Announcement" }
                            } else {
                                "${announcements.size} Announcements"
                            },
                            style = MaterialTheme.typography.labelLarge,
                            color = SquadWhite,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowForward,
                            contentDescription = null,
                            tint = SquadGold,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }
            }

            // Center 3D stacked card deck area
            BoxWithConstraints(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .widthIn(max = 460.dp)
                    .padding(horizontal = 22.dp),
                contentAlignment = Alignment.Center
            ) {
                val deckCardHeight = (maxHeight * 0.66f).coerceIn(300.dp, 420.dp)

                if (orderedNotifications.isEmpty()) {
                    EmptyDeckCard(
                        isRefreshing = uiState.isSquadLoading,
                        hasHistory = clearedHistory.isNotEmpty(),
                        onRefresh = onRefresh,
                        onOpenHistory = { showHistorySheet = true }
                    )
                } else {
                    val stackSlice = orderedNotifications.take(4)
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(deckCardHeight + 108.dp)
                                .testTag("notifications_card_deck"),
                            contentAlignment = Alignment.BottomCenter
                        ) {
                            // Draw back cards first (highest depth underneath)
                            for (depth in (stackSlice.size - 1) downTo 1) {
                                val bgItem = stackSlice[depth]
                                key(bgItem.id) {
                                    PeekingDeckCard(
                                        notification = bgItem,
                                        depth = depth,
                                        cardHeight = deckCardHeight,
                                        reducedMotion = reducedMotion,
                                        onSelect = {
                                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                            promotedId = bgItem.id
                                        }
                                    )
                                }
                            }

                            // Active front card with swipe-left (Clear) & swipe-right (Done)
                            val front = stackSlice.first()
                            key(front.id) {
                                FrontDeckCard(
                                    notification = front,
                                    cardHeight = deckCardHeight,
                                    reducedMotion = reducedMotion,
                                    onView = { openNotificationTarget(front) },
                                    onClearToHistory = {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        onClearToHistory(front)
                                    },
                                    onMarkDoneToHistory = {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        onClearToHistory(front)
                                    }
                                )
                            }
                        }

                        Spacer(Modifier.height(14.dp))

                        Text(
                            text = "${orderedNotifications.size} left",
                            style = MaterialTheme.typography.labelMedium.copy(fontFamily = MonoFontFamily),
                            color = SquadTextMuted,
                            modifier = Modifier.testTag("notifications_remaining_count")
                        )
                    }
                }
            }

            // Bottom peeking Notification History tray (styled after reference bottom edge stack)
            NotificationHistoryTray(
                history = clearedHistory,
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                    showHistorySheet = true
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .widthIn(max = 520.dp)
                    .navigationBarsPadding()
            )
        }
    }

    if (showHistorySheet) {
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = { showHistorySheet = false },
            sheetState = sheetState,
            containerColor = SquadSurface,
            contentColor = SquadWhite,
            shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
            dragHandle = {
                Box(
                    modifier = Modifier
                        .padding(top = 12.dp, bottom = 6.dp)
                        .size(width = 40.dp, height = 4.dp)
                        .clip(CircleShape)
                        .background(SquadOutline)
                )
            }
        ) {
            NotificationHistorySheetContent(
                history = clearedHistory,
                onView = { entry ->
                    showHistorySheet = false
                    openNotificationTarget(entry.notification)
                },
                onRestore = { entry ->
                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                    onRestoreFromHistory(entry.notification.id)
                    promotedId = entry.notification.id
                },
                onClearAll = {
                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                    onClearHistory()
                },
                onClose = { showHistorySheet = false }
            )
        }
    }

    if (showAnnouncementsSheet && announcements.isNotEmpty()) {
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = { showAnnouncementsSheet = false },
            sheetState = sheetState,
            containerColor = SquadSurface,
            contentColor = SquadWhite,
            shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(horizontal = 20.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = "Announcements",
                    style = MaterialTheme.typography.headlineSmall,
                    color = SquadWhite
                )
                announcements.forEach { ann ->
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = SquadSurfaceElevated,
                        border = BorderStroke(1.dp, SquadGold.copy(alpha = 0.35f)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(18.dp))
                            .clickable {
                                showAnnouncementsSheet = false
                                previewPopup = ann
                            }
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Surface(
                                shape = CircleShape,
                                color = SquadGoldMuted,
                                modifier = Modifier.size(40.dp)
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(Icons.Rounded.Campaign, null, tint = SquadGold, modifier = Modifier.size(20.dp))
                                }
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = ann.title.ifBlank { "Announcement" },
                                    style = MaterialTheme.typography.titleSmall,
                                    color = SquadWhite,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                if (ann.text.isNotBlank()) {
                                    Text(
                                        text = ann.text,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = SquadTextSecondary,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                            Icon(Icons.AutoMirrored.Rounded.ArrowForward, null, tint = SquadGold, modifier = Modifier.size(18.dp))
                        }
                    }
                }
                Spacer(Modifier.height(12.dp))
            }
        }
    }

    val activePreview = previewPopup
    if (activePreview != null) {
        AdminAnnouncementDialog(
            announcement = activePreview,
            onDismiss = { previewPopup = null },
            onNavigateRoute = { serverRoute ->
                previewPopup = null
                onNavigateTarget(serverRoute, "")
            },
            onOpenExternalLink = { link ->
                previewPopup = null
                onOpenExternalLink(link)
            }
        )
    }
}

@Composable
private fun PeekingDeckCard(
    notification: NotificationItem,
    depth: Int,
    cardHeight: androidx.compose.ui.unit.Dp,
    reducedMotion: Boolean,
    onSelect: () -> Unit
) {
    val style = remember(notification.route) { notificationCategoryStyle(notification.route) }
    val targetOffsetY = -(depth * 36).dp
    val targetScale = (1f - depth * 0.068f).coerceAtLeast(0.76f)
    val targetAlpha = (1f - depth * 0.14f).coerceAtLeast(0.45f)

    val animatedOffsetY by animateDpAsState(
        targetValue = targetOffsetY,
        animationSpec = if (reducedMotion) tween(1) else spring(stiffness = Spring.StiffnessMediumLow),
        label = "deckOffsetY"
    )
    val animatedScale by animateFloatAsState(
        targetValue = targetScale,
        animationSpec = if (reducedMotion) tween(1) else spring(stiffness = Spring.StiffnessMediumLow),
        label = "deckScale"
    )
    val animatedAlpha by animateFloatAsState(
        targetValue = targetAlpha,
        animationSpec = if (reducedMotion) tween(1) else tween(220),
        label = "deckAlpha"
    )

    val surfaceTone = lerp(SquadSurfaceElevated, SquadCharcoal, (depth * 0.28f).coerceIn(0f, 0.72f))
    val borderColor = if (!notification.read) style.accent.copy(alpha = 0.28f) else SquadOutline.copy(alpha = 0.55f)
    val badgeText = remember(notification.createdAt, style.label) {
        "${style.label} • ${formatNotificationBadgeTime(notification.createdAt)}"
    }

    Surface(
        shape = RoundedCornerShape(28.dp),
        color = surfaceTone,
        border = BorderStroke(1.dp, borderColor),
        shadowElevation = (14 - depth * 3).coerceAtLeast(2).dp,
        modifier = Modifier
            .fillMaxWidth()
            .height(cardHeight)
            .zIndex((10 - depth).toFloat())
            .graphicsLayer {
                scaleX = animatedScale
                scaleY = animatedScale
                alpha = animatedAlpha
                translationY = animatedOffsetY.toPx()
            }
            .clip(RoundedCornerShape(28.dp))
            .clickable(onClick = onSelect)
            .testTag("notification_peek_card_${notification.id}")
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 18.dp, vertical = 12.dp)
        ) {
            Surface(
                shape = RoundedCornerShape(999.dp),
                color = style.container.copy(alpha = 0.85f)
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    Icon(style.icon, null, tint = style.accent, modifier = Modifier.size(12.dp))
                    Text(
                        text = badgeText,
                        style = MaterialTheme.typography.labelSmall.copy(fontFamily = MonoFontFamily),
                        color = style.accent,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}

@Composable
private fun FrontDeckCard(
    notification: NotificationItem,
    cardHeight: androidx.compose.ui.unit.Dp,
    reducedMotion: Boolean,
    onView: () -> Unit,
    onClearToHistory: () -> Unit,
    onMarkDoneToHistory: () -> Unit
) {
    val style = remember(notification.route) { notificationCategoryStyle(notification.route) }
    val imageModel = remember(notification.image) { DataUriHelper.toCoilImageModel(notification.image) }
    val scope = rememberCoroutineScope()
    val density = LocalDensity.current
    val swipeThresholdPx = with(density) { 112.dp.toPx() }
    val dismissDistancePx = with(density) { 520.dp.toPx() }

    val offsetX = remember { Animatable(0f) }
    var isAnimatingOut by remember { mutableStateOf(false) }

    fun dismissCard(toRight: Boolean, onComplete: () -> Unit) {
        if (isAnimatingOut) return
        isAnimatingOut = true
        if (reducedMotion) {
            onComplete()
            return
        }
        scope.launch {
            offsetX.animateTo(
                targetValue = if (toRight) dismissDistancePx else -dismissDistancePx,
                animationSpec = tween(durationMillis = 220)
            )
            onComplete()
        }
    }

    val dragProgress = (offsetX.value / swipeThresholdPx).coerceIn(-1f, 1f)
    val rotationDeg = if (reducedMotion) 0f else (offsetX.value / dismissDistancePx) * 14f
    val borderColor = when {
        dragProgress < -0.25f -> SquadError.copy(alpha = 0.7f)
        dragProgress > 0.25f -> SquadSuccess.copy(alpha = 0.7f)
        !notification.read -> SquadGold.copy(alpha = 0.55f)
        else -> SquadOutline
    }

    Surface(
        shape = RoundedCornerShape(28.dp),
        color = SquadSurfaceElevated,
        border = BorderStroke(1.2.dp, borderColor),
        shadowElevation = 18.dp,
        modifier = Modifier
            .fillMaxWidth()
            .height(cardHeight)
            .zIndex(20f)
            .offset { IntOffset(offsetX.value.roundToInt(), 0) }
            .graphicsLayer {
                rotationZ = rotationDeg
            }
            .pointerInput(notification.id, isAnimatingOut) {
                if (isAnimatingOut) return@pointerInput
                detectHorizontalDragGestures(
                    onDragCancel = {
                        scope.launch {
                            offsetX.animateTo(0f, spring(stiffness = Spring.StiffnessMedium))
                        }
                    },
                    onDragEnd = {
                        when {
                            offsetX.value <= -swipeThresholdPx -> dismissCard(toRight = false, onComplete = onClearToHistory)
                            offsetX.value >= swipeThresholdPx -> dismissCard(toRight = true, onComplete = onMarkDoneToHistory)
                            else -> scope.launch {
                                offsetX.animateTo(0f, spring(stiffness = Spring.StiffnessMedium))
                            }
                        }
                    },
                    onHorizontalDrag = { change, dragAmount ->
                        change.consume()
                        scope.launch {
                            offsetX.snapTo(offsetX.value + dragAmount)
                        }
                    }
                )
            }
            .testTag("notification_card_${notification.id}")
    ) {
        Box(modifier = Modifier.fillMaxSize()) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 22.dp, vertical = 20.dp)
            ) {
                // Top category + timestamp pills row (mirroring reference card pills)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = style.container
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(style.icon, null, tint = style.accent, modifier = Modifier.size(14.dp))
                            Text(
                                text = style.label,
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontFamily = MonoFontFamily,
                                    fontWeight = FontWeight.SemiBold
                                ),
                                color = style.accent
                            )
                        }
                    }

                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = SquadSurfaceHigh
                    ) {
                        Text(
                            text = formatNotificationBadgeTime(notification.createdAt),
                            style = MaterialTheme.typography.labelSmall.copy(fontFamily = MonoFontFamily),
                            color = SquadTextSecondary,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                            maxLines = 1
                        )
                    }

                    Spacer(Modifier.weight(1f))

                    if (!notification.read) {
                        Box(
                            modifier = Modifier
                                .size(9.dp)
                                .clip(CircleShape)
                                .background(SquadGold)
                        )
                    }
                }

                Spacer(Modifier.height(18.dp))

                // Scrollable notification content
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        text = notification.title.ifBlank { style.label },
                        style = MaterialTheme.typography.headlineLarge.copy(
                            fontSize = 24.sp,
                            lineHeight = 30.sp
                        ),
                        color = SquadWhite
                    )

                    if (notification.text.isNotBlank()) {
                        Text(
                            text = notification.text,
                            style = MaterialTheme.typography.bodyLarge,
                            color = SquadTextSecondary
                        )
                    }

                    if (imageModel != null) {
                        AsyncImage(
                            model = imageModel,
                            contentDescription = notification.title,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(150.dp)
                                .clip(RoundedCornerShape(16.dp))
                        )
                    }
                }

                Spacer(Modifier.height(16.dp))

                // Action bar matching reference: [ X ]  [  View  ]  [ ✓ ]
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Surface(
                        shape = CircleShape,
                        color = SquadErrorContainer,
                        border = BorderStroke(1.dp, SquadError.copy(alpha = 0.35f)),
                        modifier = Modifier.size(48.dp)
                    ) {
                        IconButton(
                            onClick = { dismissCard(toRight = false, onComplete = onClearToHistory) },
                            modifier = Modifier.testTag("notif_clear_button")
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Close,
                                contentDescription = "Clear notification to history",
                                tint = SquadError,
                                modifier = Modifier.size(22.dp)
                            )
                        }
                    }

                    Button(
                        onClick = onView,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = SquadGold,
                            contentColor = SquadOnGold
                        ),
                        shape = RoundedCornerShape(999.dp),
                        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 12.dp),
                        modifier = Modifier
                            .weight(1f)
                            .height(50.dp)
                            .testTag("notif_view_button")
                    ) {
                        Text(
                            text = "View",
                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold)
                        )
                    }

                    Surface(
                        shape = CircleShape,
                        color = SquadSuccessContainer,
                        border = BorderStroke(1.dp, SquadSuccess.copy(alpha = 0.35f)),
                        modifier = Modifier.size(48.dp)
                    ) {
                        IconButton(
                            onClick = { dismissCard(toRight = true, onComplete = onMarkDoneToHistory) },
                            modifier = Modifier.testTag("notif_done_button")
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Check,
                                contentDescription = "Mark read and move to history",
                                tint = SquadSuccess,
                                modifier = Modifier.size(22.dp)
                            )
                        }
                    }
                }
            }

            // Swipe feedback badge overlay
            AnimatedVisibility(
                visible = abs(dragProgress) > 0.22f,
                enter = fadeIn(tween(100)),
                exit = fadeOut(tween(100)),
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(top = 64.dp, end = 22.dp)
            ) {
                val isRight = dragProgress > 0f
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = if (isRight) SquadSuccessContainer else SquadErrorContainer,
                    border = BorderStroke(1.dp, if (isRight) SquadSuccess else SquadError)
                ) {
                    Text(
                        text = if (isRight) "DONE" else "CLEAR",
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontFamily = MonoFontFamily,
                            fontWeight = FontWeight.SemiBold
                        ),
                        color = if (isRight) SquadSuccess else SquadError,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 5.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun EmptyDeckCard(
    isRefreshing: Boolean,
    hasHistory: Boolean,
    onRefresh: () -> Unit,
    onOpenHistory: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(28.dp),
        color = SquadSurface,
        border = BorderStroke(1.dp, SquadOutlineSubtle),
        modifier = Modifier
            .fillMaxWidth()
            .testTag("notifications_empty_state")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 28.dp, vertical = 36.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Surface(
                shape = CircleShape,
                color = SquadGoldMuted,
                modifier = Modifier.size(64.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = Icons.Rounded.NotificationsNone,
                        contentDescription = null,
                        tint = SquadGold,
                        modifier = Modifier.size(30.dp)
                    )
                }
            }
            Text(
                text = "All caught up",
                style = MaterialTheme.typography.headlineSmall,
                color = SquadWhite,
                textAlign = TextAlign.Center
            )
            Text(
                text = "Payroll updates, HR decisions, and Squad mentions will stack here as they arrive.",
                style = MaterialTheme.typography.bodyMedium,
                color = SquadTextSecondary,
                textAlign = TextAlign.Center
            )
            Spacer(Modifier.height(4.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedButton(
                    onClick = onRefresh,
                    enabled = !isRefreshing,
                    border = BorderStroke(1.dp, SquadOutline),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.height(48.dp)
                ) {
                    Icon(Icons.Rounded.Refresh, null, tint = SquadWhite, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(if (isRefreshing) "Refreshing…" else "Refresh", color = SquadWhite)
                }
                if (hasHistory) {
                    Button(
                        onClick = onOpenHistory,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = SquadGold,
                            contentColor = SquadOnGold
                        ),
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.height(48.dp)
                    ) {
                        Icon(Icons.Rounded.History, null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("History", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
private fun NotificationHistoryTray(
    history: List<ClearedNotificationEntry>,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val first = history.getOrNull(0)
    val second = history.getOrNull(1)

    Column(
        modifier = modifier
            .padding(horizontal = 24.dp)
            .clip(RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp))
            .clickable(onClick = onClick)
            .testTag("notif_history_tray"),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        if (history.isEmpty()) {
            Surface(
                shape = RoundedCornerShape(topStart = 22.dp, topEnd = 22.dp),
                color = SquadSurface.copy(alpha = 0.72f),
                border = BorderStroke(1.dp, SquadOutlineSubtle),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(54.dp)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(horizontal = 18.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center
                ) {
                    Icon(
                        imageVector = Icons.Rounded.History,
                        contentDescription = null,
                        tint = SquadTextMuted,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = "History (0)",
                        style = MaterialTheme.typography.labelMedium,
                        color = SquadTextMuted
                    )
                }
            }
        } else {
            // Subtle label pill above the tilted peeking cards
            Surface(
                shape = RoundedCornerShape(999.dp),
                color = SquadSurface,
                border = BorderStroke(1.dp, SquadOutlineSubtle),
                modifier = Modifier.padding(bottom = 8.dp)
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(Icons.Rounded.History, null, tint = SquadGold, modifier = Modifier.size(15.dp))
                    Text(
                        text = "History (${history.size})",
                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                        color = SquadWhite
                    )
                }
            }

            // Tilted peeking mini-cards matching the bottom edge of the reference screenshot
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(74.dp),
                contentAlignment = Alignment.BottomCenter
            ) {
                if (second != null) {
                    val secondStyle = notificationCategoryStyle(second.notification.route)
                    Surface(
                        shape = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp),
                        color = SquadSurface,
                        border = BorderStroke(1.dp, SquadOutlineSubtle),
                        modifier = Modifier
                            .fillMaxWidth(0.54f)
                            .height(62.dp)
                            .align(Alignment.BottomStart)
                            .offset(x = 4.dp, y = 8.dp)
                            .graphicsLayer { rotationZ = -6f }
                    ) {
                        Column(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Surface(
                                shape = RoundedCornerShape(999.dp),
                                color = secondStyle.container
                            ) {
                                Text(
                                    text = formatClearedRelativeTime(second.clearedAtMillis),
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontFamily = MonoFontFamily,
                                        fontSize = 10.sp
                                    ),
                                    color = secondStyle.accent,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                                    maxLines = 1
                                )
                            }
                            Text(
                                text = second.notification.title.ifBlank { secondStyle.label },
                                style = MaterialTheme.typography.labelSmall,
                                color = SquadTextMuted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }

                if (first != null) {
                    val firstStyle = notificationCategoryStyle(first.notification.route)
                    Surface(
                        shape = RoundedCornerShape(topStart = 22.dp, topEnd = 22.dp),
                        color = SquadSurfaceElevated,
                        border = BorderStroke(1.dp, SquadOutline.copy(alpha = 0.7f)),
                        shadowElevation = 8.dp,
                        modifier = Modifier
                            .fillMaxWidth(if (second != null) 0.62f else 0.9f)
                            .height(70.dp)
                            .align(if (second != null) Alignment.BottomEnd else Alignment.BottomCenter)
                            .offset(x = if (second != null) (-2).dp else 0.dp, y = 4.dp)
                            .graphicsLayer { rotationZ = if (second != null) 3.5f else 0f }
                    ) {
                        Column(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Surface(
                                    shape = RoundedCornerShape(999.dp),
                                    color = firstStyle.container
                                ) {
                                    Text(
                                        text = formatClearedRelativeTime(first.clearedAtMillis),
                                        style = MaterialTheme.typography.labelSmall.copy(
                                            fontFamily = MonoFontFamily,
                                            fontSize = 10.sp
                                        ),
                                        color = firstStyle.accent,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                                        maxLines = 1
                                    )
                                }
                            }
                            Text(
                                text = first.notification.title.ifBlank { firstStyle.label },
                                style = MaterialTheme.typography.titleSmall,
                                color = SquadWhite,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun NotificationHistorySheetContent(
    history: List<ClearedNotificationEntry>,
    onView: (ClearedNotificationEntry) -> Unit,
    onRestore: (ClearedNotificationEntry) -> Unit,
    onClearAll: () -> Unit,
    onClose: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 20.dp)
            .padding(bottom = 18.dp)
            .testTag("notif_history_sheet")
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column {
                Text(
                    text = "Notification History",
                    style = MaterialTheme.typography.headlineSmall,
                    color = SquadWhite
                )
                Text(
                    text = if (history.isEmpty()) "Nothing cleared yet" else "${history.size} cleared on this device",
                    style = MaterialTheme.typography.labelMedium,
                    color = SquadTextMuted
                )
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (history.isNotEmpty()) {
                    TextButton(
                        onClick = onClearAll,
                        modifier = Modifier.testTag("notif_history_clear_all")
                    ) {
                        Icon(Icons.Rounded.DeleteSweep, null, tint = SquadError, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(4.dp))
                        Text("Clear all", color = SquadError)
                    }
                }
                IconButton(onClick = onClose) {
                    Icon(Icons.Rounded.Close, contentDescription = "Close history", tint = SquadTextSecondary)
                }
            }
        }

        Spacer(Modifier.height(10.dp))
        HorizontalDivider(color = SquadOutlineSubtle)
        Spacer(Modifier.height(12.dp))

        if (history.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 36.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = "Cleared notifications are saved here temporarily so you can view or restore them anytime.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = SquadTextSecondary,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.alpha(0.9f)
                )
            }
        } else {
            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 420.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                items(history, key = { it.notification.id }) { entry ->
                    val notif = entry.notification
                    val style = remember(notif.route) { notificationCategoryStyle(notif.route) }
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = SquadSurfaceElevated,
                        border = BorderStroke(1.dp, SquadOutlineSubtle),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Surface(
                                    shape = CircleShape,
                                    color = style.container,
                                    modifier = Modifier.size(36.dp)
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        Icon(style.icon, null, tint = style.accent, modifier = Modifier.size(18.dp))
                                    }
                                }
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = notif.title.ifBlank { style.label },
                                        style = MaterialTheme.typography.titleSmall,
                                        color = SquadWhite,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "${style.label} • ${formatClearedRelativeTime(entry.clearedAtMillis)}",
                                        style = MaterialTheme.typography.labelSmall.copy(fontFamily = MonoFontFamily),
                                        color = SquadTextMuted,
                                        maxLines = 1
                                    )
                                }
                            }
                            if (notif.text.isNotBlank()) {
                                Text(
                                    text = notif.text,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = SquadTextSecondary,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.End,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                TextButton(
                                    onClick = { onRestore(entry) },
                                    modifier = Modifier.testTag("notif_history_restore_${notif.id}")
                                ) {
                                    Icon(Icons.AutoMirrored.Rounded.Undo, null, tint = SquadTextSecondary, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(4.dp))
                                    Text("Restore", color = SquadTextSecondary)
                                }
                                Spacer(Modifier.width(4.dp))
                                TextButton(
                                    onClick = { onView(entry) },
                                    modifier = Modifier.testTag("notif_history_view_${notif.id}")
                                ) {
                                    Text("View", color = SquadGold, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AdminAnnouncementDialog(
    announcement: AdminAnnouncement,
    onDismiss: () -> Unit,
    onNavigateRoute: (String) -> Unit,
    onOpenExternalLink: (String) -> Unit
) {
    val imageModel = remember(announcement.image) { DataUriHelper.toCoilImageModel(announcement.image) }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = SquadSurface,
            border = BorderStroke(1.dp, SquadGold.copy(alpha = 0.45f)),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp)
                .testTag("admin_announcement_dialog")
        ) {
            Column(
                modifier = Modifier.padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Rounded.Campaign, null, tint = SquadGold)
                        Text("ANNOUNCEMENT", style = MaterialTheme.typography.labelMedium, color = SquadGold)
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Rounded.Close, contentDescription = "Close announcement", tint = SquadWhite)
                    }
                }

                if (imageModel != null) {
                    AsyncImage(
                        model = imageModel,
                        contentDescription = announcement.title,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .fillMaxWidth()
                            .aspectRatio(16f / 10f)
                            .clip(RoundedCornerShape(16.dp))
                    )
                }

                if (announcement.title.isNotBlank()) {
                    Text(announcement.title, style = MaterialTheme.typography.headlineSmall, color = SquadWhite)
                }
                if (announcement.text.isNotBlank()) {
                    Text(announcement.text, style = MaterialTheme.typography.bodyMedium, color = SquadTextSecondary)
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    if (announcement.route.isNotBlank() && !announcement.route.equals("announcement", ignoreCase = true)) {
                        Button(
                            onClick = { onNavigateRoute(announcement.route) },
                            colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                        ) {
                            Text("Open", fontWeight = FontWeight.Bold)
                        }
                    } else if (announcement.link.isNotBlank()) {
                        Button(
                            onClick = { onOpenExternalLink(announcement.link) },
                            colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                        ) {
                            Icon(Icons.AutoMirrored.Rounded.OpenInNew, null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Open Link", fontWeight = FontWeight.Bold)
                        }
                    } else {
                        Button(
                            onClick = onDismiss,
                            colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                        ) {
                            Text("Got it", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AppUpdateDialog(
    settings: SquadSettings,
    updateAvailable: Boolean,
    currentVersion: String,
    onOpenDownloadUrl: (String) -> Unit,
    onDismissOptional: () -> Unit
) {
    val isMandatoryBlock = updateAvailable && settings.mandatory

    Dialog(
        onDismissRequest = { if (!isMandatoryBlock) onDismissOptional() },
        properties = DialogProperties(
            dismissOnBackPress = !isMandatoryBlock,
            dismissOnClickOutside = !isMandatoryBlock,
            usePlatformDefaultWidth = false
        )
    ) {
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = SquadSurface,
            border = BorderStroke(
                1.dp,
                if (updateAvailable) SquadGold.copy(alpha = 0.5f) else SquadOutlineSubtle
            ),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp)
                .testTag("app_update_dialog")
        ) {
            Column(
                modifier = Modifier.padding(22.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Surface(
                        shape = CircleShape,
                        color = if (updateAvailable) SquadGoldMuted else SquadSuccess.copy(alpha = 0.16f),
                        modifier = Modifier.size(44.dp)
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(
                                imageVector = if (updateAvailable) Icons.Rounded.SystemUpdate else Icons.Rounded.CheckCircle,
                                contentDescription = null,
                                tint = if (updateAvailable) SquadGold else SquadSuccess,
                                modifier = Modifier.size(22.dp)
                            )
                        }
                    }
                    Column {
                        Text(
                            text = when {
                                !updateAvailable -> "You're up to date"
                                settings.mandatory -> "Required App Update"
                                else -> "Update Available"
                            },
                            style = MaterialTheme.typography.titleMedium,
                            color = SquadWhite
                        )
                        Text(
                            text = if (updateAvailable && settings.version.isNotBlank()) {
                                "Latest v${settings.version} • Installed v$currentVersion"
                            } else {
                                "Installed version v$currentVersion"
                            },
                            style = MaterialTheme.typography.labelMedium,
                            color = if (updateAvailable) SquadGold else SquadSuccess
                        )
                    }
                }

                if (updateAvailable) {
                    Text(
                        text = settings.notes.ifBlank {
                            "A newer release of Shreyas Squad is available with HRMS improvements and fixes."
                        },
                        style = MaterialTheme.typography.bodyMedium,
                        color = SquadTextSecondary
                    )

                    if (settings.url.isNotBlank()) {
                        Button(
                            onClick = { onOpenDownloadUrl(settings.url) },
                            colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(50.dp)
                                .testTag("app_update_open_button")
                        ) {
                            Icon(Icons.AutoMirrored.Rounded.OpenInNew, null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(8.dp))
                            Text("Download Update", fontWeight = FontWeight.Bold)
                        }
                    }

                    if (!isMandatoryBlock) {
                        OutlinedButton(
                            onClick = onDismissOptional,
                            border = BorderStroke(1.dp, SquadOutlineSubtle),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = SquadTextSecondary),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                        ) {
                            Text("Later")
                        }
                    }
                } else {
                    Text(
                        text = "You are running the latest supported version of Shreyas Squad connected to hrms.shreyasops.com.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = SquadTextSecondary
                    )
                    Button(
                        onClick = onDismissOptional,
                        colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                    ) {
                        Text("Close", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}
