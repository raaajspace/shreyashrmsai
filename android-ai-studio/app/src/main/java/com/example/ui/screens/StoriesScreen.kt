package com.example.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AddPhotoAlternate
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.BookmarkBorder
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.util.lerp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil.compose.AsyncImage
import com.example.R
import com.example.data.model.DirectoryMember
import com.example.data.model.SquadPost
import com.example.ui.components.MemberAvatar
import com.example.ui.components.SquadMediaVideoPlayer
import com.example.ui.state.ShreyasUiState
import com.example.ui.theme.DisplayFontFamily
import com.example.ui.theme.MonoFontFamily
import com.example.ui.theme.SquadCharcoal
import com.example.ui.theme.SquadError
import com.example.ui.theme.SquadGold
import com.example.ui.theme.SquadGoldMuted
import com.example.ui.theme.SquadOnGold
import com.example.ui.theme.SquadOutline
import com.example.ui.theme.SquadOutlineSubtle
import com.example.ui.theme.SquadSurface
import com.example.ui.theme.SquadSurfaceElevated
import com.example.ui.theme.SquadSurfaceHigh
import com.example.ui.theme.SquadTextMuted
import com.example.ui.theme.SquadTextSecondary
import com.example.ui.theme.SquadWhite
import com.example.util.DataUriHelper
import com.example.util.EphemeralStoryStore
import com.example.util.LocalReducedMotion
import java.text.SimpleDateFormat
import java.util.Locale
import kotlin.math.abs
import kotlinx.coroutines.launch

private fun formatStoryDateLabel(raw: String): String {
    val trimmed = raw.trim()
    if (trimmed.isBlank()) return "Recent"
    val datePart = trimmed.take(10)
    if (datePart.length == 10 && datePart[4] == '-' && datePart[7] == '-') {
        return try {
            val inFmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
            val outFmt = SimpleDateFormat("MMM d", Locale.US)
            inFmt.parse(datePart)?.let { outFmt.format(it) } ?: datePart
        } catch (_: Exception) {
            datePart
        }
    }
    return trimmed.take(12)
}

private fun storyExpiryBadge(story: SquadPost): String {
    if (story.expiresAtMillis > 0L) {
        return EphemeralStoryStore.formatRemaining(story.expiresAtMillis)
    }
    val createdMs = EphemeralStoryStore.parseServerCreatedMillis(story.createdAt)
    if (createdMs != null) {
        return EphemeralStoryStore.formatRemaining(createdMs + EphemeralStoryStore.TWELVE_HOURS_MS)
    }
    return "12h story"
}

private fun resolveStoryAuthorName(story: SquadPost, member: DirectoryMember?): String {
    if (story.authorName.isNotBlank()) return story.authorName
    if (story.official) return "Shreyas Squad"
    return member?.name?.ifBlank { "Squad Member" } ?: "Squad Member"
}

private fun resolveStoryAuthorHandle(story: SquadPost, member: DirectoryMember?): String {
    val raw = story.authorUsername.ifBlank { member?.displayHandle.orEmpty() }
    return raw.trim().removePrefix("@")
}

private fun resolveStoryAuthorPhoto(story: SquadPost, member: DirectoryMember?): String? {
    return story.authorPhoto.ifBlank { member?.photo.orEmpty() }.takeIf { it.isNotBlank() }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StoriesScreen(
    uiState: ShreyasUiState,
    initialStoryId: String,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onOpenNotifications: () -> Unit,
    onOpenAuthorProfile: (String) -> Unit,
    onToggleLike: (String) -> Unit,
    onToggleSave: (String) -> Unit,
    onCreateEphemeralStory: (String, Uri?, () -> Unit) -> Unit,
    onDeleteEphemeralStory: (String) -> Unit,
    onPurgeExpired: () -> Unit
) {
    val peopleById = uiState.peopleById
    val reducedMotion = LocalReducedMotion.current
    val haptic = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()

    // Ensure expired 12h stories are swept whenever Stories View opens
    LaunchedEffect(Unit) { onPurgeExpired() }

    // Server-authorized stories
    val storyItems = uiState.activeStories

    val employee = uiState.workspace?.employee
    val rawFirstName = employee?.firstName?.ifBlank {
        uiState.session?.displayName?.substringBefore(" ")
    }?.trim().orEmpty().ifBlank { "Member" }
    val displayFirstName = remember(rawFirstName) {
        rawFirstName.lowercase(Locale.getDefault()).replaceFirstChar { it.titlecase(Locale.getDefault()) }
    }

    var activeDetailPost by remember { mutableStateOf<SquadPost?>(null) }
    var showStoryIndexSheet by remember { mutableStateOf(false) }
    var showCreateStorySheet by remember { mutableStateOf(false) }
    var fullScreenVideoUrl by remember { mutableStateOf<String?>(null) }

    val startIndex = remember(storyItems, initialStoryId) {
        if (storyItems.isEmpty()) 0
        else storyItems.indexOfFirst { it.id == initialStoryId }.takeIf { it >= 0 } ?: 0
    }

    val pagerState = rememberPagerState(
        initialPage = startIndex,
        pageCount = { storyItems.size.coerceAtLeast(1) }
    )

    LaunchedEffect(startIndex, storyItems.size) {
        if (storyItems.isNotEmpty() && startIndex in storyItems.indices && pagerState.currentPage != startIndex) {
            pagerState.scrollToPage(startIndex)
        }
    }

    val currentStory = storyItems.getOrNull(pagerState.currentPage)
    val currentAuthorMember = currentStory?.let { peopleById[it.authorId] }

    val liveDetailPost = activeDetailPost?.let { selected ->
        storyItems.firstOrNull { it.id == selected.id } ?: selected
    }

    val clusterMembers = remember(currentStory, storyItems, peopleById) {
        buildList<DirectoryMember> {
            storyItems.forEach { s ->
                val member = peopleById[s.authorId]
                if (member != null && none { it.id == member.id }) add(member)
            }
        }.take(3)
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    0.0f to SquadSurfaceElevated,
                    0.35f to SquadSurface,
                    0.75f to SquadCharcoal,
                    1.0f to SquadCharcoal
                )
            )
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding(),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Top bar matching reference: Avatar + greeting on left, Bell + Close on right (zero Chat!)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .widthIn(max = 560.dp)
                    .padding(horizontal = 20.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    MemberAvatar(
                        photoUrl = uiState.authenticatedEmployeePhoto,
                        fullName = employee?.fullName ?: displayFirstName,
                        size = 40.dp,
                        highlightBorderColor = SquadGold.copy(alpha = 0.45f)
                    )
                    Text(
                        text = "${stringResource(R.string.home_greeting_prefix)} $displayFirstName",
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Medium),
                        color = SquadWhite,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Surface(
                            shape = CircleShape,
                            color = SquadCharcoal.copy(alpha = 0.45f),
                            border = BorderStroke(1.dp, SquadOutline.copy(alpha = 0.7f)),
                            modifier = Modifier.size(48.dp)
                        ) {
                            IconButton(
                                onClick = onOpenNotifications,
                                modifier = Modifier.testTag("stories_notifications_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Notifications,
                                    contentDescription = stringResource(R.string.cd_notifications),
                                    tint = SquadWhite,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        }
                        if (uiState.unreadNotificationsCount > 0) {
                            Box(
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .offset(x = (-10).dp, y = 10.dp)
                                    .size(8.dp)
                                    .clip(CircleShape)
                                    .background(SquadGold)
                            )
                        }
                    }

                    Surface(
                        shape = CircleShape,
                        color = SquadCharcoal.copy(alpha = 0.45f),
                        border = BorderStroke(1.dp, SquadOutline.copy(alpha = 0.7f)),
                        modifier = Modifier.size(48.dp)
                    ) {
                        IconButton(
                            onClick = onBack,
                            modifier = Modifier.testTag("stories_close_button")
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Close,
                                contentDescription = stringResource(R.string.cd_close),
                                tint = SquadWhite,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                    }
                }
            }

            if (storyItems.isEmpty()) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .padding(horizontal = 28.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Surface(
                        shape = RoundedCornerShape(36.dp),
                        color = SquadSurface,
                        border = BorderStroke(1.dp, SquadOutlineSubtle),
                        modifier = Modifier.fillMaxWidth().widthIn(max = 420.dp)
                    ) {
                        Column(
                            modifier = Modifier.padding(horizontal = 28.dp, vertical = 40.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Surface(
                                shape = CircleShape,
                                color = SquadGoldMuted,
                                modifier = Modifier.size(64.dp)
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(Icons.Rounded.AutoAwesome, null, tint = SquadGold, modifier = Modifier.size(30.dp))
                                }
                            }
                            Text(
                                text = "No active stories",
                                style = MaterialTheme.typography.headlineSmall,
                                color = SquadWhite
                            )
                            Text(
                                text = "Any Squad member can share a story. New stories are shared with the Squad and expire after 12 hours.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = SquadTextSecondary,
                                textAlign = TextAlign.Center
                            )
                            Spacer(Modifier.height(6.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                OutlinedButton(
                                    onClick = onRefresh,
                                    border = BorderStroke(1.dp, SquadOutline),
                                    shape = RoundedCornerShape(999.dp),
                                    modifier = Modifier.height(48.dp)
                                ) {
                                    Icon(Icons.Rounded.Refresh, null, tint = SquadWhite, modifier = Modifier.size(18.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text("Refresh", color = SquadWhite)
                                }
                                Button(
                                    onClick = { showCreateStorySheet = true },
                                    colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadOnGold),
                                    shape = RoundedCornerShape(999.dp),
                                    modifier = Modifier.height(48.dp)
                                ) {
                                    Icon(Icons.Rounded.Add, null, modifier = Modifier.size(18.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text("Add Story", fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }
                }
            } else {
                // Centered editorial Story header with live 12h expiry & author details
                AnimatedContent(
                    targetState = currentStory,
                    transitionSpec = {
                        if (reducedMotion) fadeIn(tween(1)) togetherWith fadeOut(tween(1))
                        else fadeIn(tween(220)) togetherWith fadeOut(tween(160))
                    },
                    label = "storyHeaderTransition",
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 24.dp, vertical = 6.dp)
                ) { story ->
                    val member = story?.let { peopleById[it.authorId] }
                    val headline = if (story != null) resolveStoryAuthorName(story, member) else "Stories"
                    val handle = if (story != null) resolveStoryAuthorHandle(story, member) else ""
                    val metaParts = buildList {
                        if (handle.isNotBlank()) add("@$handle")
                        if (story != null) add(storyExpiryBadge(story))
                        add("${storyItems.size} active")
                    }.joinToString(" · ")

                    val engagementLabel = buildString {
                        val likes = story?.likes ?: 0
                        if (likes > 0) append("$likes likes · ")
                        append(if (story?.isLocalEphemeral == true) "Expires" else "Squad story")
                    }

                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = headline,
                            style = MaterialTheme.typography.displaySmall.copy(
                                fontFamily = DisplayFontFamily,
                                fontWeight = FontWeight.Bold,
                                fontSize = 30.sp,
                                lineHeight = 34.sp
                            ),
                            color = SquadWhite,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.clickable(enabled = member != null) {
                                member?.id?.let(onOpenAuthorProfile)
                            }
                        )
                        Text(
                            text = metaParts,
                            style = MaterialTheme.typography.bodySmall.copy(
                                fontFamily = MonoFontFamily,
                                letterSpacing = 0.2.sp
                            ),
                            color = SquadGold.copy(alpha = 0.92f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.padding(top = 2.dp)
                        ) {
                            if (clusterMembers.isNotEmpty()) {
                                Row(horizontalArrangement = Arrangement.spacedBy((-8).dp)) {
                                    clusterMembers.forEach { m ->
                                        MemberAvatar(
                                            photoUrl = m.photo,
                                            fullName = m.name,
                                            size = 24.dp,
                                            highlightBorderColor = SquadSurface
                                        )
                                    }
                                }
                            }
                            Text(
                                text = engagementLabel,
                                style = MaterialTheme.typography.labelMedium,
                                color = SquadTextSecondary,
                                maxLines = 1
                            )
                        }
                    }
                }

                // Rounded-squircle peeking story carousel
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .padding(vertical = 14.dp),
                    contentAlignment = Alignment.Center
                ) {
                    HorizontalPager(
                        state = pagerState,
                        contentPadding = PaddingValues(horizontal = 42.dp),
                        pageSpacing = 14.dp,
                        beyondViewportPageCount = 1,
                        modifier = Modifier
                            .fillMaxSize()
                            .testTag("stories_carousel_pager")
                    ) { page ->
                        val story = storyItems[page]
                        val author = peopleById[story.authorId]
                        val pageOffset = ((pagerState.currentPage - page) + pagerState.currentPageOffsetFraction)
                        val clamped = abs(pageOffset).coerceIn(0f, 1f)
                        val scale = if (reducedMotion) 1f else lerp(1f, 0.88f, clamped)
                        val alpha = if (reducedMotion) 1f else lerp(1f, 0.62f, clamped)

                        StorySquircleCard(
                            story = story,
                            author = author,
                            pageIndex = page,
                            totalCount = storyItems.size,
                            isFocused = clamped < 0.25f,
                            onClick = {
                                if (page == pagerState.currentPage) {
                                    activeDetailPost = story
                                } else {
                                    scope.launch { pagerState.animateScrollToPage(page) }
                                }
                            },
                            onOpenVideo = { url -> fullScreenVideoUrl = url },
                            modifier = Modifier
                                .fillMaxWidth()
                                .fillMaxHeight()
                                .graphicsLayer {
                                    scaleX = scale
                                    scaleY = scale
                                    this.alpha = alpha
                                }
                        )
                    }
                }
            }

            // Bottom floating capsule bar + circular '+' button (any user can post a 12h story!)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .widthIn(max = 520.dp)
                    .padding(horizontal = 24.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = SquadSurface.copy(alpha = 0.92f),
                    border = BorderStroke(1.dp, SquadOutline.copy(alpha = 0.65f)),
                    shadowElevation = 10.dp
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        IconButton(
                            onClick = onBack,
                            modifier = Modifier.testTag("stories_home_button")
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Home,
                                contentDescription = stringResource(R.string.nav_home),
                                tint = SquadTextSecondary,
                                modifier = Modifier.size(22.dp)
                            )
                        }

                        Surface(
                            shape = CircleShape,
                            color = SquadSurfaceHigh,
                            border = BorderStroke(1.dp, SquadGold.copy(alpha = 0.45f)),
                            modifier = Modifier
                                .size(48.dp)
                                .clip(CircleShape)
                                .clickable(enabled = storyItems.isNotEmpty()) {
                                    haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    showStoryIndexSheet = true
                                }
                                .testTag("stories_index_button")
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                MemberAvatar(
                                    photoUrl = currentStory?.let { resolveStoryAuthorPhoto(it, currentAuthorMember) }
                                        ?: uiState.authenticatedEmployeePhoto,
                                    fullName = currentStory?.let { resolveStoryAuthorName(it, currentAuthorMember) }
                                        ?: displayFirstName,
                                    size = 34.dp
                                )
                            }
                        }

                        IconButton(
                            onClick = {
                                val active = currentStory ?: return@IconButton
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                onToggleLike(active.id)
                            },
                            enabled = currentStory != null,
                            modifier = Modifier.testTag("stories_like_button")
                        ) {
                            val liked = currentStory?.liked == true
                            Icon(
                                imageVector = if (liked) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                                contentDescription = stringResource(R.string.cd_like),
                                tint = if (liked) SquadError else SquadWhite,
                                modifier = Modifier.size(22.dp)
                            )
                        }
                    }
                }

                // Right circular '+' button — always enabled so ANY user can share a 12h story
                Surface(
                    shape = CircleShape,
                    color = SquadSurfaceElevated,
                    border = BorderStroke(1.dp, SquadGold.copy(alpha = 0.5f)),
                    shadowElevation = 10.dp,
                    modifier = Modifier.size(52.dp)
                ) {
                    IconButton(
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            showCreateStorySheet = true
                        },
                        modifier = Modifier.testTag("stories_create_button")
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Add,
                            contentDescription = "Share 12h story",
                            tint = SquadGold,
                            modifier = Modifier.size(24.dp)
                        )
                    }
                }
            }
        }
    }

    if (liveDetailPost != null) {
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = { activeDetailPost = null },
            sheetState = sheetState,
            containerColor = SquadSurface,
            contentColor = SquadWhite,
            shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)
        ) {
            StoryDetailSheetContent(
                story = liveDetailPost,
                author = peopleById[liveDetailPost.authorId],
                currentEmployeeId = uiState.currentEmployeeId,
                onAuthorClick = { id ->
                    activeDetailPost = null
                    onOpenAuthorProfile(id)
                },
                onToggleLike = { onToggleLike(liveDetailPost.id) },
                onToggleSave = { onToggleSave(liveDetailPost.id) },
                onDeleteLocal = {
                    activeDetailPost = null
                    onDeleteEphemeralStory(liveDetailPost.id)
                },
                onOpenVideo = { url -> fullScreenVideoUrl = url },
                onClose = { activeDetailPost = null }
            )
        }
    }

    if (showStoryIndexSheet && storyItems.isNotEmpty()) {
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = { showStoryIndexSheet = false },
            sheetState = sheetState,
            containerColor = SquadSurface,
            contentColor = SquadWhite,
            shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("Active Stories (12h)", style = MaterialTheme.typography.headlineSmall, color = SquadWhite)
                LazyColumn(
                    modifier = Modifier.fillMaxWidth().heightIn(max = 360.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    itemsIndexed(storyItems, key = { _, item -> item.id }) { index, item ->
                        val member = peopleById[item.authorId]
                        val isActive = index == pagerState.currentPage
                        val handle = resolveStoryAuthorHandle(item, member)
                        Surface(
                            shape = RoundedCornerShape(18.dp),
                            color = if (isActive) SquadSurfaceHigh else SquadSurfaceElevated,
                            border = BorderStroke(
                                1.dp,
                                if (isActive) SquadGold.copy(alpha = 0.5f) else SquadOutlineSubtle
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(18.dp))
                                .clickable {
                                    showStoryIndexSheet = false
                                    scope.launch { pagerState.animateScrollToPage(index) }
                                }
                        ) {
                            Row(
                                modifier = Modifier.padding(12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                MemberAvatar(
                                    photoUrl = resolveStoryAuthorPhoto(item, member),
                                    fullName = resolveStoryAuthorName(item, member),
                                    size = 42.dp,
                                    highlightBorderColor = if (isActive) SquadGold else null
                                )
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = resolveStoryAuthorName(item, member),
                                        style = MaterialTheme.typography.titleSmall,
                                        color = SquadWhite,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    val sub = listOfNotNull(
                                        handle.takeIf { it.isNotBlank() }?.let { "@$it" },
                                        storyExpiryBadge(item)
                                    ).joinToString(" • ")
                                    Text(
                                        text = sub,
                                        style = MaterialTheme.typography.labelSmall.copy(fontFamily = MonoFontFamily),
                                        color = SquadTextSecondary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Text(
                                    text = "${index + 1}/${storyItems.size}",
                                    style = MaterialTheme.typography.labelSmall.copy(fontFamily = MonoFontFamily),
                                    color = if (isActive) SquadGold else SquadTextMuted
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    if (showCreateStorySheet) {
        CreateEphemeralStoryBottomSheet(
            isSubmitting = uiState.isSubmittingAction,
            onDismiss = { showCreateStorySheet = false },
            onPublish = { caption, mediaUri ->
                onCreateEphemeralStory(caption, mediaUri) {
                    showCreateStorySheet = false
                }
            }
        )
    }

    if (fullScreenVideoUrl != null) {
        Dialog(
            onDismissRequest = { fullScreenVideoUrl = null },
            properties = DialogProperties(usePlatformDefaultWidth = false)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(SquadCharcoal)
                    .statusBarsPadding()
            ) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    SquadMediaVideoPlayer(
                        videoUrl = fullScreenVideoUrl!!,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
                IconButton(
                    onClick = { fullScreenVideoUrl = null },
                    modifier = Modifier.align(Alignment.TopEnd).padding(16.dp)
                ) {
                    Icon(Icons.Rounded.Close, stringResource(R.string.cd_close), tint = SquadWhite)
                }
            }
        }
    }
}

@Composable
private fun StorySquircleCard(
    story: SquadPost,
    author: DirectoryMember?,
    pageIndex: Int,
    totalCount: Int,
    isFocused: Boolean,
    onClick: () -> Unit,
    onOpenVideo: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val firstPhoto = remember(story.media, story.image) {
        val mediaImg = story.media.firstOrNull { !it.isVideo && it.url.isNotBlank() }?.url
        DataUriHelper.toStoryCoilImageModel(context, mediaImg ?: story.image)
    }
    val firstVideo = remember(story.media) {
        story.media.firstOrNull { it.isVideo && it.url.isNotBlank() }?.url
    }

    Surface(
        shape = RoundedCornerShape(42.dp),
        color = SquadSurfaceElevated,
        border = BorderStroke(
            width = if (isFocused) 1.2.dp else 1.dp,
            color = if (isFocused) SquadGold.copy(alpha = 0.38f) else SquadOutlineSubtle
        ),
        shadowElevation = if (isFocused) 20.dp else 6.dp,
        modifier = modifier
            .clip(RoundedCornerShape(42.dp))
            .clickable(onClick = onClick)
            .testTag("story_card_${story.id}")
    ) {
        Box(modifier = Modifier.fillMaxSize()) {
            when {
                firstPhoto != null -> {
                    AsyncImage(
                        model = firstPhoto,
                        contentDescription = story.text.ifBlank { resolveStoryAuthorName(story, author) },
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                }
                firstVideo != null -> {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(
                                Brush.radialGradient(
                                    listOf(SquadGold.copy(alpha = 0.2f), SquadSurfaceElevated, SquadCharcoal)
                                )
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Surface(
                            shape = CircleShape,
                            color = SquadCharcoal.copy(alpha = 0.78f),
                            border = BorderStroke(1.dp, SquadGold.copy(alpha = 0.6f)),
                            modifier = Modifier
                                .size(68.dp)
                                .clip(CircleShape)
                                .clickable { onOpenVideo(firstVideo) }
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = Icons.Rounded.PlayArrow,
                                    contentDescription = "Play video story",
                                    tint = SquadGold,
                                    modifier = Modifier.size(34.dp)
                                )
                            }
                        }
                    }
                }
                else -> {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(
                                Brush.radialGradient(
                                    listOf(SquadGold.copy(alpha = 0.16f), SquadSurfaceElevated, SquadCharcoal)
                                )
                            )
                            .padding(horizontal = 28.dp, vertical = 48.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = story.text.ifBlank { "Shared a 12-hour story" },
                            style = MaterialTheme.typography.headlineMedium.copy(
                                fontFamily = DisplayFontFamily,
                                lineHeight = 32.sp
                            ),
                            color = SquadWhite,
                            textAlign = TextAlign.Center,
                            maxLines = 7,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }

            // Atmospheric gradient scrims
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(92.dp)
                    .align(Alignment.TopCenter)
                    .background(Brush.verticalGradient(listOf(SquadCharcoal.copy(alpha = 0.62f), Color.Transparent)))
            )
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(140.dp)
                    .align(Alignment.BottomCenter)
                    .background(Brush.verticalGradient(listOf(Color.Transparent, SquadCharcoal.copy(alpha = 0.88f))))
            )

            // Top index & 12h expiry pill
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .align(Alignment.TopCenter)
                    .padding(horizontal = 20.dp, vertical = 18.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = SquadCharcoal.copy(alpha = 0.64f),
                    border = BorderStroke(1.dp, SquadWhite.copy(alpha = 0.14f))
                ) {
                    Text(
                        text = "${pageIndex + 1} / $totalCount",
                        style = MaterialTheme.typography.labelSmall.copy(fontFamily = MonoFontFamily),
                        color = SquadWhite,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                    )
                }

                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = SquadGoldMuted
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(Icons.Rounded.Schedule, null, tint = SquadGold, modifier = Modifier.size(12.dp))
                        Text(
                            text = storyExpiryBadge(story),
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontFamily = MonoFontFamily,
                                fontWeight = FontWeight.SemiBold
                            ),
                            color = SquadGold
                        )
                    }
                }
            }

            // Bottom subtle caption excerpt on media cards
            if ((firstPhoto != null || firstVideo != null) && story.text.isNotBlank()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .align(Alignment.BottomCenter)
                        .padding(horizontal = 22.dp, vertical = 20.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        text = story.text,
                        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium),
                        color = SquadWhite,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "Tap to view details",
                        style = MaterialTheme.typography.labelSmall,
                        color = SquadGold.copy(alpha = 0.9f)
                    )
                }
            }
        }
    }
}

@Composable
private fun StoryDetailSheetContent(
    story: SquadPost,
    author: DirectoryMember?,
    currentEmployeeId: String,
    onAuthorClick: (String) -> Unit,
    onToggleLike: () -> Unit,
    onToggleSave: () -> Unit,
    onDeleteLocal: () -> Unit,
    onOpenVideo: (String) -> Unit,
    onClose: () -> Unit
) {
    val context = LocalContext.current
    val authorName = resolveStoryAuthorName(story, author)
    val authorHandle = resolveStoryAuthorHandle(story, author)
    val canDeleteLocal = story.authorId == currentEmployeeId && currentEmployeeId.isNotBlank()

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp)
            .padding(bottom = 20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier
                    .weight(1f)
                    .clickable(enabled = !story.official && author != null) {
                        author?.id?.let(onAuthorClick)
                    }
            ) {
                MemberAvatar(
                    photoUrl = resolveStoryAuthorPhoto(story, author),
                    fullName = authorName,
                    size = 44.dp,
                    highlightBorderColor = SquadGold
                )
                Column {
                    Text(authorName, style = MaterialTheme.typography.titleMedium, color = SquadWhite)
                    val meta = listOfNotNull(
                        authorHandle.takeIf { it.isNotBlank() }?.let { "@$it" },
                        storyExpiryBadge(story)
                    ).joinToString(" • ")
                    Text(
                        text = meta,
                        style = MaterialTheme.typography.labelSmall.copy(fontFamily = MonoFontFamily),
                        color = SquadGold
                    )
                }
            }
            IconButton(onClick = onClose) {
                Icon(Icons.Rounded.Close, stringResource(R.string.cd_close), tint = SquadTextSecondary)
            }
        }

        val legacyImg = remember(story.image) { DataUriHelper.toStoryCoilImageModel(context, story.image) }
        if (legacyImg != null) {
            AsyncImage(
                model = legacyImg,
                contentDescription = story.text,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxWidth().aspectRatio(4f / 5f).clip(RoundedCornerShape(20.dp))
            )
        }

        if (story.media.isNotEmpty()) {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                items(story.media, key = { it.id.ifBlank { it.url } }) { media ->
                    val model = remember(media.url) { DataUriHelper.toStoryCoilImageModel(context, media.url) }
                    if (media.isVideo) {
                        Surface(
                            shape = RoundedCornerShape(18.dp),
                            color = SquadSurfaceElevated,
                            border = BorderStroke(1.dp, SquadGold.copy(alpha = 0.4f)),
                            modifier = Modifier
                                .size(width = 240.dp, height = 280.dp)
                                .clip(RoundedCornerShape(18.dp))
                                .clickable { onOpenVideo(media.url) }
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(Icons.Rounded.PlayArrow, "Play video", tint = SquadGold, modifier = Modifier.size(44.dp))
                            }
                        }
                    } else if (model != null) {
                        AsyncImage(
                            model = model,
                            contentDescription = "Story attachment",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.size(width = 240.dp, height = 280.dp).clip(RoundedCornerShape(18.dp))
                        )
                    }
                }
            }
        }

        if (story.text.isNotBlank()) {
            Text(story.text, style = MaterialTheme.typography.bodyLarge, color = SquadWhite)
        }

        Text(
            text = if (story.isLocalEphemeral) {
                "New stories expire after 12 hours."
            } else {
                "Visible until the server expiry."
            },
            style = MaterialTheme.typography.bodySmall,
            color = SquadTextMuted
        )

        HorizontalDivider(color = SquadOutlineSubtle)

        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Button(
                onClick = onToggleLike,
                colors = ButtonDefaults.buttonColors(
                    containerColor = if (story.liked) SquadError.copy(alpha = 0.18f) else SquadSurfaceElevated,
                    contentColor = if (story.liked) SquadError else SquadWhite
                ),
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier.weight(1f).height(48.dp)
            ) {
                Icon(
                    imageVector = if (story.liked) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(Modifier.width(6.dp))
                Text("${story.likes} Likes")
            }

            if (canDeleteLocal) {
                OutlinedButton(
                    onClick = onDeleteLocal,
                    border = BorderStroke(1.dp, SquadError.copy(alpha = 0.45f)),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.weight(1f).height(48.dp)
                ) {
                    Icon(Icons.Rounded.DeleteOutline, null, tint = SquadError, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Delete", color = SquadError)
                }
            } else {
                OutlinedButton(
                    onClick = onToggleSave,
                    border = BorderStroke(1.dp, if (story.saved) SquadGold else SquadOutline),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.weight(1f).height(48.dp)
                ) {
                    Icon(
                        imageVector = if (story.saved) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder,
                        contentDescription = null,
                        tint = if (story.saved) SquadGold else SquadWhite,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(Modifier.width(6.dp))
                    Text(if (story.saved) "Saved" else "Save", color = if (story.saved) SquadGold else SquadWhite)
                }
            }
        }
    }
}

/**
 * Reusable 12-hour ephemeral story composer sheet used by Home, Feed, and Stories View.
 * New stories expire on the shared HRMS server after 12 hours.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CreateEphemeralStoryBottomSheet(
    isSubmitting: Boolean,
    onDismiss: () -> Unit,
    onPublish: (String, Uri?) -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var caption by remember { mutableStateOf("") }
    var pickedUri by remember { mutableStateOf<Uri?>(null) }

    val picker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) pickedUri = uri
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = SquadSurface,
        contentColor = SquadWhite,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 20.dp)
                .padding(bottom = 22.dp)
                .testTag("create_story_sheet"),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column {
                    Text("New 12h Story", style = MaterialTheme.typography.headlineSmall, color = SquadWhite)
                    Text(
                        text = "Shared securely • Expires in 12 hours",
                        style = MaterialTheme.typography.labelSmall.copy(fontFamily = MonoFontFamily),
                        color = SquadGold
                    )
                }
                IconButton(onClick = onDismiss) {
                    Icon(Icons.Rounded.Close, stringResource(R.string.cd_close), tint = SquadTextSecondary)
                }
            }

            if (pickedUri != null) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(180.dp)
                        .clip(RoundedCornerShape(18.dp))
                        .background(SquadSurfaceElevated)
                ) {
                    AsyncImage(
                        model = pickedUri,
                        contentDescription = "Selected story preview",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                    Surface(
                        shape = CircleShape,
                        color = SquadCharcoal.copy(alpha = 0.8f),
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .padding(8.dp)
                            .size(48.dp)
                    ) {
                        IconButton(onClick = { pickedUri = null }) {
                            Icon(Icons.Rounded.Close, "Remove media", tint = SquadWhite, modifier = Modifier.size(18.dp))
                        }
                    }
                }
            }

            OutlinedTextField(
                value = caption,
                onValueChange = { caption = it.take(500) },
                placeholder = { Text("Share a moment with your Squad…", color = SquadTextMuted) },
                minLines = 3,
                maxLines = 5,
                colors = squadTextFieldColors(),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().testTag("story_caption_input")
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedButton(
                    onClick = {
                        picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo))
                    },
                    border = BorderStroke(1.dp, SquadOutline),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.height(50.dp)
                ) {
                    Icon(Icons.Rounded.AddPhotoAlternate, null, tint = SquadGold, modifier = Modifier.size(20.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(if (pickedUri == null) "Media" else "Change", color = SquadWhite)
                }

                Button(
                    onClick = { onPublish(caption.trim(), pickedUri) },
                    enabled = !isSubmitting && (caption.isNotBlank() || pickedUri != null),
                    colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadOnGold),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1f).height(50.dp).testTag("story_publish_button")
                ) {
                    Text(if (isSubmitting) "Sharing…" else "Share 12h Story", fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}
