package com.example.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.animateColorAsState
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
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Reply
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.BookmarkBorder
import androidx.compose.material.icons.rounded.ChatBubbleOutline
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.DynamicFeed
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.Flag
import androidx.compose.material.icons.rounded.AlternateEmail
import androidx.compose.material.icons.rounded.Fullscreen
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.PhotoLibrary
import androidx.compose.material.icons.rounded.Poll
import androidx.compose.material.icons.rounded.PushPin
import androidx.compose.material.icons.rounded.Repeat
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil.compose.AsyncImage
import com.example.R
import com.example.data.model.DirectoryMember
import com.example.data.model.PostMedia
import com.example.data.model.SquadPost
import com.example.ui.components.MemberAvatar
import com.example.ui.components.ShimmerBlock
import com.example.ui.components.SquadEmptyState
import com.example.ui.components.SquadErrorState
import com.example.ui.components.SquadMediaVideoPlayer
import com.example.ui.components.floatingNavBottomPadding
import com.example.ui.state.PostDraftState
import com.example.ui.state.ShreyasUiState
import com.example.ui.theme.SquadCharcoal
import com.example.ui.theme.SquadError
import com.example.ui.theme.SquadGold
import com.example.ui.theme.SquadGoldMuted
import com.example.ui.theme.SquadOutline
import com.example.ui.theme.SquadOutlineSubtle
import com.example.ui.theme.SquadSurface
import com.example.ui.theme.SquadSurfaceElevated
import com.example.ui.theme.SquadTextMuted
import com.example.ui.theme.SquadTextSecondary
import com.example.ui.theme.SquadWhite
import com.example.util.DataUriHelper

// Exact 5 reaction emojis supported by PR #17 section 7.4
private val SupportedReactions = listOf("❤️", "👍", "🎉", "🔥", "👏")

private enum class FeedTabFilter(val label: String) {
    ALL("All"),
    FOLLOWING("Following"),
    SAVED("Saved"),
    VIDEOS("Videos")
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FeedScreen(
    uiState: ShreyasUiState,
    onRefresh: () -> Unit,
    onOpenNotifications: () -> Unit,
    onOpenMenu: () -> Unit,
    onOpenAuthorProfile: (String) -> Unit,
    onOpenStories: (String) -> Unit,
    onCreateEphemeralStory: (String, Uri?, () -> Unit) -> Unit,
    onUploadDraftMedia: (List<Uri>) -> Unit,
    onRemoveDraftMedia: (String) -> Unit,
    onUpdateDraftText: (String) -> Unit,
    onCreatePost: (String, List<String>, List<String>, Boolean, () -> Unit) -> Unit,
    onToggleLike: (String) -> Unit,
    onReact: (String, String) -> Unit,
    onAddComment: (String, String, String?, () -> Unit) -> Unit,
    onVotePoll: (String, String) -> Unit,
    onRepost: (String, String) -> Unit,
    onToggleSave: (String) -> Unit,
    onReportPost: (String) -> Unit,
    onEditOwnPost: (String, String, () -> Unit) -> Unit,
    onDeleteOwnPost: (String) -> Unit
) {
    var selectedTab by rememberSaveable { mutableStateOf(FeedTabFilter.ALL) }
    var searchQuery by rememberSaveable { mutableStateOf("") }
    var showComposerSheet by remember { mutableStateOf(false) }
    var showStoryComposerSheet by remember { mutableStateOf(false) }
    var activeCommentPostId by remember { mutableStateOf<String?>(null) }
    var repostTargetPost by remember { mutableStateOf<SquadPost?>(null) }
    var reportingPostId by remember { mutableStateOf<String?>(null) }
    var editingPost by remember { mutableStateOf<SquadPost?>(null) }
    var deletingPostId by remember { mutableStateOf<String?>(null) }
    var activeStory by remember { mutableStateOf<SquadPost?>(null) }
    var fullScreenVideoUrl by remember { mutableStateOf<String?>(null) }

    val peopleById = uiState.peopleById
    val postingEnabled = uiState.squad.settings.posting
    val isAdminUser = uiState.isAdminUser
    val stories = uiState.activeStories

    val adminPosts = uiState.adminFeedPosts
    val visiblePosts by remember(adminPosts, uiState.squad.following, selectedTab, searchQuery, peopleById) {
        derivedStateOf {
            val q = searchQuery.trim().lowercase()
            adminPosts.filter { post ->
                val matchesTab = when (selectedTab) {
                    FeedTabFilter.ALL -> true
                    FeedTabFilter.FOLLOWING -> post.authorId in uiState.squad.following || post.official
                    FeedTabFilter.SAVED -> post.saved
                    FeedTabFilter.VIDEOS -> post.hasVideo
                }
                val author = peopleById[post.authorId]
                val authorName = post.authorName.ifBlank {
                    if (post.official) "shreyas squad" else author?.name.orEmpty()
                }.lowercase()
                val authorHandle = post.authorUsername.ifBlank { author?.displayHandle.orEmpty() }.lowercase()
                val matchesQuery = q.isEmpty() ||
                    post.text.lowercase().contains(q) ||
                    authorName.contains(q) ||
                    authorHandle.contains(q)
                matchesTab && matchesQuery
            }
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(SquadCharcoal)
            .statusBarsPadding()
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            SquadTopBar(
                unreadCount = uiState.unreadNotificationsCount,
                onOpenNotifications = onOpenNotifications,
                onOpenMenu = onOpenMenu
            )

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column {
                        Text("Squad Feed", style = MaterialTheme.typography.headlineLarge, color = SquadWhite)
                        if (!isAdminUser) {
                            Text(
                                text = "Official updates by Admin & Super Admin",
                                style = MaterialTheme.typography.labelSmall,
                                color = SquadTextMuted
                            )
                        }
                    }
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = SquadGoldMuted,
                        border = BorderStroke(1.dp, SquadGold.copy(alpha = 0.4f)),
                        modifier = Modifier
                            .heightIn(min = 48.dp)
                            .clip(RoundedCornerShape(999.dp))
                            .clickable {
                                onOpenStories(stories.firstOrNull()?.id ?: "latest")
                            }
                            .testTag("feed_open_stories_button")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Text(
                                text = if (stories.isNotEmpty()) "Stories (${stories.size})" else "Stories",
                                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
                                color = SquadGold
                            )
                        }
                    }
                }

                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    placeholder = { Text("Search posts or authors…", color = SquadTextMuted) },
                    leadingIcon = { Icon(Icons.Rounded.Search, null, tint = SquadGold) },
                    trailingIcon = {
                        if (searchQuery.isNotEmpty()) {
                            IconButton(onClick = { searchQuery = "" }) {
                                Icon(Icons.Rounded.Close, stringResource(R.string.cd_clear_search), tint = SquadTextSecondary)
                            }
                        }
                    },
                    singleLine = true,
                    colors = squadTextFieldColors(),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
            }

            LazyRow(
                contentPadding = PaddingValues(horizontal = 20.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(FeedTabFilter.entries, key = { it.name }) { tab ->
                    val selected = selectedTab == tab
                    FilterChip(
                        selected = selected,
                        onClick = { selectedTab = tab },
                        label = { Text(tab.label) },
                        colors = FilterChipDefaults.filterChipColors(
                            containerColor = SquadSurface,
                            labelColor = SquadTextSecondary,
                            selectedContainerColor = SquadGold,
                            selectedLabelColor = SquadCharcoal
                        )
                    )
                }
            }

            PullToRefreshBox(
                isRefreshing = uiState.isSquadLoading && uiState.squad.posts.isNotEmpty(),
                onRefresh = onRefresh,
                modifier = Modifier.fillMaxSize()
            ) {
                when {
                    uiState.isSquadLoading && uiState.squad.posts.isEmpty() -> FeedSkeletonList()
                    !uiState.squadError.isNullOrBlank() && uiState.squad.posts.isEmpty() -> {
                        Box(Modifier.padding(20.dp)) {
                            SquadErrorState(message = uiState.squadError, onRetry = onRefresh)
                        }
                    }
                    visiblePosts.isEmpty() && stories.isEmpty() -> {
                        Box(Modifier.padding(20.dp)) {
                            SquadEmptyState(
                                icon = Icons.Rounded.DynamicFeed,
                                title = if (selectedTab == FeedTabFilter.SAVED) "No saved posts" else "No posts yet",
                                subtitle = if (selectedTab == FeedTabFilter.SAVED) {
                                    "Bookmark posts from the Squad Feed to view them here."
                                } else {
                                    "Official updates, photos, polls, and videos from Admin & Super Admin appear here."
                                },
                                actionLabel = when {
                                    selectedTab != FeedTabFilter.ALL -> "Show All Posts"
                                    postingEnabled && isAdminUser -> "Create Post"
                                    else -> "Refresh"
                                },
                                onAction = {
                                    when {
                                        selectedTab != FeedTabFilter.ALL -> selectedTab = FeedTabFilter.ALL
                                        postingEnabled && isAdminUser -> showComposerSheet = true
                                        else -> onRefresh()
                                    }
                                }
                            )
                        }
                    }
                    else -> {
                        val feedBottomClearance = floatingNavBottomPadding(extraBottom = 76.dp)
                        LazyColumn(
                            contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 4.dp, bottom = feedBottomClearance),
                            verticalArrangement = Arrangement.spacedBy(14.dp),
                            modifier = Modifier.fillMaxSize().testTag("squad_feed_list")
                        ) {
                            // 12h Stories Strip (any user can post; auto-removes after 12h)
                            if (selectedTab == FeedTabFilter.ALL) {
                                item(key = "stories_strip") {
                                    LazyRow(
                                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                                        contentPadding = PaddingValues(horizontal = 4.dp, vertical = 4.dp)
                                    ) {
                                        item(key = "add_story_tile") {
                                            Column(
                                                horizontalAlignment = Alignment.CenterHorizontally,
                                                verticalArrangement = Arrangement.spacedBy(6.dp),
                                                modifier = Modifier
                                                    .width(72.dp)
                                                    .clickable { showStoryComposerSheet = true }
                                                    .testTag("feed_add_story_button")
                                            ) {
                                                Box(contentAlignment = Alignment.BottomEnd) {
                                                    MemberAvatar(
                                                        photoUrl = uiState.authenticatedEmployeePhoto,
                                                        fullName = uiState.activeEmployee?.fullName ?: "You",
                                                        size = 62.dp,
                                                        highlightBorderColor = SquadOutline
                                                    )
                                                    Surface(
                                                        shape = CircleShape,
                                                        color = SquadGold,
                                                        border = BorderStroke(2.dp, SquadCharcoal),
                                                        modifier = Modifier.size(22.dp)
                                                    ) {
                                                        Box(contentAlignment = Alignment.Center) {
                                                            Icon(Icons.Rounded.Add, "Post 12h story", tint = SquadCharcoal, modifier = Modifier.size(14.dp))
                                                        }
                                                    }
                                                }
                                                Text(
                                                    text = "Your Story",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = SquadGold,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            }
                                        }
                                        items(stories, key = { "story_${it.id}" }) { story ->
                                            val author = peopleById[story.authorId]
                                            val sName = story.authorName.ifBlank { author?.firstName ?: "Story" }
                                            val sPhoto = story.authorPhoto.ifBlank { author?.photo.orEmpty() }.takeIf { it.isNotBlank() }
                                            Column(
                                                horizontalAlignment = Alignment.CenterHorizontally,
                                                verticalArrangement = Arrangement.spacedBy(6.dp),
                                                modifier = Modifier
                                                    .width(72.dp)
                                                    .clickable { onOpenStories(story.id) }
                                            ) {
                                                MemberAvatar(
                                                    photoUrl = sPhoto,
                                                    fullName = sName,
                                                    size = 62.dp,
                                                    highlightBorderColor = SquadGold
                                                )
                                                Text(
                                                    text = sName.substringBefore(" "),
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = SquadWhite,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            }
                                        }
                                    }
                                }
                            }

                            items(visiblePosts, key = { it.id }) { post ->
                                SquadPostCard(
                                    post = post,
                                    peopleById = peopleById,
                                    currentEmployeeId = uiState.currentEmployeeId,
                                    postingEnabled = postingEnabled && isAdminUser,
                                    isFocused = uiState.focusedTargetId == post.id,
                                    onOpenFullScreenVideo = { fullScreenVideoUrl = it },
                                    onAuthorClick = { id -> if (id != "official" && id.isNotBlank()) onOpenAuthorProfile(id) },
                                    onLike = { onToggleLike(post.id) },
                                    onReact = { emoji -> onReact(post.id, emoji) },
                                    onCommentClick = { activeCommentPostId = post.id },
                                    onVotePoll = { opt -> onVotePoll(post.id, opt) },
                                    onRepostClick = { repostTargetPost = post },
                                    onSave = { onToggleSave(post.id) },
                                    onReportClick = { reportingPostId = post.id },
                                    onEditClick = { editingPost = post },
                                    onDeleteClick = { deletingPostId = post.id }
                                )
                            }
                        }
                    }
                }
            }
        }

        // Only Admin / Super Admin users can publish Feed posts.
        if (postingEnabled && isAdminUser) {
            FloatingActionButton(
                onClick = { showComposerSheet = true },
                containerColor = SquadGold,
                contentColor = SquadCharcoal,
                shape = CircleShape,
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .navigationBarsPadding()
                    .padding(end = 20.dp, bottom = 84.dp)
                    .testTag("feed_create_post_fab")
            ) {
                Icon(Icons.Rounded.Add, "Create admin post", modifier = Modifier.size(26.dp))
            }
        }
    }

    if (showStoryComposerSheet) {
        CreateEphemeralStoryBottomSheet(
            isSubmitting = uiState.isSubmittingAction,
            onDismiss = { showStoryComposerSheet = false },
            onPublish = { caption, uri ->
                onCreateEphemeralStory(caption, uri) { showStoryComposerSheet = false }
            }
        )
    }

    if (showComposerSheet && isAdminUser) {
        PostComposerBottomSheet(
            draft = uiState.postDraft,
            allPeople = uiState.squad.people,
            isUploadingMedia = uiState.isUploadingMedia,
            isSubmitting = uiState.isSubmittingAction,
            onDismiss = { showComposerSheet = false },
            onUpdateDraftText = onUpdateDraftText,
            onPickMedia = onUploadDraftMedia,
            onRemoveMedia = onRemoveDraftMedia,
            onPublish = { text, pollOpts, taggedIds, isStory ->
                onCreatePost(text, pollOpts, taggedIds, isStory) { showComposerSheet = false }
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
                    SquadMediaVideoPlayer(videoUrl = fullScreenVideoUrl!!, modifier = Modifier.fillMaxWidth())
                }
                IconButton(
                    onClick = { fullScreenVideoUrl = null },
                    modifier = Modifier.align(Alignment.TopEnd).padding(16.dp)
                ) {
                    Icon(Icons.Rounded.Close, "Close video", tint = SquadWhite)
                }
            }
        }
    }

    val activeCommentPost = uiState.squad.posts.find { it.id == activeCommentPostId }
    if (activeCommentPost != null) {
        CommentsBottomSheet(
            post = activeCommentPost,
            peopleById = peopleById,
            isSubmitting = uiState.isSubmittingAction,
            onDismiss = { activeCommentPostId = null },
            onSendComment = { text, replyTo ->
                onAddComment(activeCommentPost.id, text, replyTo) {}
            }
        )
    }

    if (repostTargetPost != null && isAdminUser) {
        RepostDialog(
            isSubmitting = uiState.isSubmittingAction,
            onDismiss = { repostTargetPost = null },
            onConfirm = { caption ->
                onRepost(repostTargetPost!!.id, caption)
                repostTargetPost = null
            }
        )
    }

    if (reportingPostId != null) {
        AlertDialog(
            onDismissRequest = { reportingPostId = null },
            containerColor = SquadSurface,
            titleContentColor = SquadWhite,
            textContentColor = SquadTextSecondary,
            title = { Text("Report this post?") },
            text = { Text("This post will be flagged for HR & Squad moderators to review.") },
            confirmButton = {
                Button(
                    onClick = {
                        onReportPost(reportingPostId!!)
                        reportingPostId = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = SquadError, contentColor = SquadWhite)
                ) { Text("Report") }
            },
            dismissButton = {
                TextButton(onClick = { reportingPostId = null }) { Text("Cancel", color = SquadTextSecondary) }
            }
        )
    }

    if (editingPost != null) {
        EditPostDialog(
            initialText = editingPost!!.text,
            isSubmitting = uiState.isSubmittingAction,
            onDismiss = { editingPost = null },
            onSave = { newText ->
                onEditOwnPost(editingPost!!.id, newText) { editingPost = null }
            }
        )
    }

    if (deletingPostId != null) {
        AlertDialog(
            onDismissRequest = { deletingPostId = null },
            containerColor = SquadSurface,
            titleContentColor = SquadWhite,
            textContentColor = SquadTextSecondary,
            title = { Text("Remove your post?") },
            text = { Text("Your post will be hidden from the Squad Feed.") },
            confirmButton = {
                Button(
                    onClick = {
                        onDeleteOwnPost(deletingPostId!!)
                        deletingPostId = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = SquadError, contentColor = SquadWhite)
                ) { Text("Remove") }
            },
            dismissButton = {
                TextButton(onClick = { deletingPostId = null }) { Text("Cancel", color = SquadTextSecondary) }
            }
        )
    }

    if (activeStory != null) {
        StoryViewerDialog(
            story = activeStory!!,
            author = peopleById[activeStory!!.authorId],
            onDismiss = { activeStory = null }
        )
    }
}

@Composable
fun SquadPostCard(
    post: SquadPost,
    peopleById: Map<String, DirectoryMember>,
    currentEmployeeId: String,
    postingEnabled: Boolean,
    onAuthorClick: (String) -> Unit,
    onLike: () -> Unit,
    onReact: (String) -> Unit,
    onCommentClick: () -> Unit,
    onVotePoll: (String) -> Unit,
    onRepostClick: () -> Unit,
    onSave: () -> Unit,
    onReportClick: () -> Unit,
    onEditClick: () -> Unit,
    onDeleteClick: () -> Unit,
    isFocused: Boolean = false,
    onOpenFullScreenVideo: ((String) -> Unit)? = null
) {
    val context = LocalContext.current
    val haptics = LocalHapticFeedback.current
    var showOverflow by remember { mutableStateOf(false) }
    var showReactionPicker by remember { mutableStateOf(false) }

    val author = peopleById[post.authorId]
    val authorName = post.authorName.ifBlank {
        if (post.official) author?.name?.ifBlank { "Shreyas Squad" } ?: "Shreyas Squad"
        else author?.name?.ifBlank { "Admin" } ?: "Admin"
    }
    val authorHandle = post.authorUsername.ifBlank {
        author?.displayHandle.orEmpty().ifBlank { if (post.official) "shreyassquad" else "" }
    }.trim().removePrefix("@")
    val authorPhoto = post.authorPhoto.ifBlank { author?.photo.orEmpty() }.takeIf { it.isNotBlank() }
    val roleLabel = when {
        post.authorRole.contains("super", ignoreCase = true) -> "SUPER ADMIN"
        author?.role?.contains("super", ignoreCase = true) == true -> "SUPER ADMIN"
        post.isAdminFeedPost -> "ADMIN"
        else -> ""
    }
    val isOwnPost = !post.official && post.authorId == currentEmployeeId

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .testTag("feed_post_${post.id}"),
        shape = RoundedCornerShape(20.dp),
        color = SquadSurface,
        border = BorderStroke(
            width = if (isFocused) 2.dp else 1.dp,
            color = when {
                isFocused -> SquadGold
                post.pinned || post.official -> SquadGold.copy(alpha = 0.4f)
                else -> SquadOutlineSubtle
            }
        )
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (post.pinned) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Icon(Icons.Rounded.PushPin, null, tint = SquadGold, modifier = Modifier.size(14.dp))
                    Text("PINNED", style = MaterialTheme.typography.labelSmall, color = SquadGold)
                }
            }

            // Admin / Super Admin Author Header (DP + Name + @username + Role Badge)
            Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Row(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(12.dp))
                        .clickable(enabled = !post.official && author != null) { onAuthorClick(post.authorId) },
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    MemberAvatar(
                        photoUrl = authorPhoto,
                        fullName = authorName,
                        size = 46.dp,
                        highlightBorderColor = SquadGold
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(
                                text = authorName,
                                style = MaterialTheme.typography.titleSmall,
                                color = SquadWhite,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f, fill = false)
                            )
                            Icon(Icons.Rounded.Verified, roleLabel.ifBlank { "Verified" }, tint = SquadGold, modifier = Modifier.size(16.dp))
                            if (roleLabel.isNotBlank()) {
                                Surface(
                                    shape = RoundedCornerShape(999.dp),
                                    color = SquadGoldMuted
                                ) {
                                    Text(
                                        text = roleLabel,
                                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                                        color = SquadGold,
                                        modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp),
                                        maxLines = 1
                                    )
                                }
                            }
                        }
                        val meta = listOfNotNull(
                            authorHandle.takeIf { it.isNotBlank() }?.let { "@$it" },
                            post.createdAt.take(10).takeIf { it.isNotBlank() }
                        ).joinToString(" • ")
                        if (meta.isNotBlank()) {
                            Text(meta, style = MaterialTheme.typography.bodySmall, color = SquadTextSecondary, maxLines = 1)
                        }
                    }
                }

                Box {
                    IconButton(onClick = { showOverflow = true }) {
                        Icon(Icons.Rounded.MoreVert, stringResource(R.string.cd_more_options), tint = SquadTextSecondary)
                    }
                    DropdownMenu(
                        expanded = showOverflow,
                        onDismissRequest = { showOverflow = false },
                        containerColor = SquadSurfaceElevated
                    ) {
                        DropdownMenuItem(
                            text = { Text("Share portal link", color = SquadWhite) },
                            leadingIcon = { Icon(Icons.Rounded.Share, null, tint = SquadGold) },
                            onClick = {
                                showOverflow = false
                                val url = "https://hrms.shreyasops.com/employee?tab=feed&target=${Uri.encode(post.id)}"
                                val shareIntent = Intent(Intent.ACTION_SEND).apply {
                                    type = "text/plain"
                                    putExtra(Intent.EXTRA_TEXT, url)
                                }
                                context.startActivity(Intent.createChooser(shareIntent, "Share Squad Post"))
                            }
                        )
                        if (isOwnPost) {
                            DropdownMenuItem(
                                text = { Text("Edit post", color = SquadWhite) },
                                leadingIcon = { Icon(Icons.Rounded.Edit, null, tint = SquadWhite) },
                                onClick = {
                                    showOverflow = false
                                    onEditClick()
                                }
                            )
                            DropdownMenuItem(
                                text = { Text("Delete post", color = SquadError) },
                                leadingIcon = { Icon(Icons.Rounded.Delete, null, tint = SquadError) },
                                onClick = {
                                    showOverflow = false
                                    onDeleteClick()
                                }
                            )
                        } else {
                            DropdownMenuItem(
                                text = { Text("Report post", color = SquadError) },
                                leadingIcon = { Icon(Icons.Rounded.Flag, null, tint = SquadError) },
                                onClick = {
                                    showOverflow = false
                                    onReportClick()
                                }
                            )
                        }
                    }
                }
            }

            if (post.text.isNotBlank()) {
                Text(post.text, style = MaterialTheme.typography.bodyLarge, color = SquadWhite)
            }

            // Tagged People chips
            if (post.tags.isNotEmpty()) {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(post.tags, key = { "${post.id}_tag_$it" }) { tagId ->
                        val tagged = peopleById[tagId]
                        if (tagged != null) {
                            Surface(
                                shape = RoundedCornerShape(999.dp),
                                color = SquadGoldMuted,
                                modifier = Modifier.clickable { onAuthorClick(tagId) }
                            ) {
                                Text(
                                    text = "@${tagged.firstName}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = SquadGold,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                )
                            }
                        }
                    }
                }
            }

            // Legacy inline data URI image
            val legacyImage = remember(post.image) { DataUriHelper.toCoilImageModel(post.image) }
            if (legacyImage != null) {
                AsyncImage(
                    model = legacyImage,
                    contentDescription = "Post image",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .fillMaxWidth()
                        .aspectRatio(4f / 3f)
                        .clip(RoundedCornerShape(16.dp))
                )
            }

            // Authenticated raw media attachments (/api/employee/squad-media/{id})
            MediaAttachmentsBlock(post.media, onOpenFullScreenVideo)

            // Embedded Repost Card
            if (!post.repostOf.isNullOrBlank()) {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = SquadSurfaceElevated,
                    border = BorderStroke(1.dp, SquadOutlineSubtle),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    val original = post.repost
                    if (original == null) {
                        Text(
                            text = "Original post is no longer available.",
                            style = MaterialTheme.typography.bodySmall,
                            color = SquadTextMuted,
                            modifier = Modifier.padding(14.dp)
                        )
                    } else {
                        val origAuthor = peopleById[original.authorId]
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Icon(Icons.Rounded.Repeat, null, tint = SquadGold, modifier = Modifier.size(14.dp))
                                Text(
                                    text = origAuthor?.name ?: if (original.authorId == "official") "Shreyas Squad" else "Squad Member",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = SquadWhite
                                )
                            }
                            if (original.text.isNotBlank()) {
                                Text(original.text, style = MaterialTheme.typography.bodyMedium, color = SquadTextSecondary)
                            }
                            val origImg = remember(original.image) { DataUriHelper.toCoilImageModel(original.image) }
                            if (origImg != null) {
                                AsyncImage(
                                    model = origImg,
                                    contentDescription = "Repost image",
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier.fillMaxWidth().aspectRatio(16f / 9f).clip(RoundedCornerShape(12.dp))
                                )
                            }
                            MediaAttachmentsBlock(original.media, onOpenFullScreenVideo)
                        }
                    }
                }
            }

            // Poll (options[] & poll[] & myVote)
            if (post.options.size >= 2) {
                val countsMap = post.poll.associate { it.option to it.count }
                val totalVotes = countsMap.values.sum()
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = SquadSurfaceElevated,
                    border = BorderStroke(1.dp, SquadOutlineSubtle),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        post.options.forEach { optionLabel ->
                            val count = countsMap[optionLabel] ?: 0
                            val fraction = if (totalVotes > 0) count.toFloat() / totalVotes.toFloat() else 0f
                            val isSelected = post.myVote == optionLabel
                            Surface(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .clickable {
                                        haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        onVotePoll(optionLabel)
                                    },
                                shape = RoundedCornerShape(12.dp),
                                color = SquadCharcoal,
                                border = BorderStroke(1.dp, if (isSelected) SquadGold else SquadOutlineSubtle)
                            ) {
                                Box(modifier = Modifier.fillMaxWidth()) {
                                    if (totalVotes > 0) {
                                        Box(
                                            modifier = Modifier
                                                .fillMaxWidth(fraction.coerceIn(0.03f, 1f))
                                                .matchParentSize()
                                                .background(if (isSelected) SquadGold.copy(alpha = 0.24f) else SquadSurfaceElevated)
                                        )
                                    }
                                    Row(
                                        modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            text = optionLabel,
                                            style = MaterialTheme.typography.bodyMedium,
                                            color = if (isSelected) SquadGold else SquadWhite,
                                            modifier = Modifier.weight(1f)
                                        )
                                        Text(
                                            text = "${(fraction * 100).toInt()}% ($count)",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = if (isSelected) SquadGold else SquadTextMuted
                                        )
                                    }
                                }
                            }
                        }
                        Text("$totalVotes total votes", style = MaterialTheme.typography.labelSmall, color = SquadTextMuted)
                    }
                }
            }

            // Active Reactions
            if (post.reactions.isNotEmpty()) {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(post.reactions.entries.toList(), key = { "${post.id}_rx_${it.key}" }) { (emoji, count) ->
                        val isMine = post.myReaction == emoji
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = if (isMine) SquadGoldMuted else SquadSurfaceElevated,
                            border = BorderStroke(1.dp, if (isMine) SquadGold else SquadOutlineSubtle),
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .clickable {
                                    haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    onReact(emoji)
                                }
                        ) {
                            Text(
                                text = "$emoji $count",
                                style = MaterialTheme.typography.labelMedium,
                                color = if (isMine) SquadGold else SquadWhite,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                            )
                        }
                    }
                }
            }

            if (showReactionPicker) {
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = SquadSurfaceElevated,
                    border = BorderStroke(1.dp, SquadOutline)
                ) {
                    Row(modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)) {
                        SupportedReactions.forEach { emoji ->
                            TextButton(onClick = {
                                haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                onReact(emoji)
                                showReactionPicker = false
                            }) {
                                Text(emoji, style = MaterialTheme.typography.titleMedium)
                            }
                        }
                    }
                }
            }

            HorizontalDivider(color = SquadOutlineSubtle)

            // Action Row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    val likeTint by animateColorAsState(if (post.liked) SquadGold else SquadTextSecondary, label = "likeTint")
                    IconButton(
                        onClick = {
                            haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            onLike()
                        },
                        modifier = Modifier.testTag("post_like_${post.id}")
                    ) {
                        Icon(
                            imageVector = if (post.liked) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                            contentDescription = stringResource(R.string.cd_like),
                            tint = likeTint,
                            modifier = Modifier.size(21.dp)
                        )
                    }
                    if (post.likes > 0) {
                        Text(post.likes.toString(), style = MaterialTheme.typography.labelMedium, color = likeTint)
                    }

                    Spacer(Modifier.width(4.dp))
                    IconButton(onClick = onCommentClick, modifier = Modifier.testTag("post_comment_${post.id}")) {
                        Icon(Icons.Rounded.ChatBubbleOutline, stringResource(R.string.cd_comment), tint = SquadTextSecondary, modifier = Modifier.size(20.dp))
                    }
                    if (post.comments.isNotEmpty()) {
                        Text(post.comments.size.toString(), style = MaterialTheme.typography.labelMedium, color = SquadTextSecondary)
                    }

                    if (postingEnabled && post.isEligibleForRepost) {
                        Spacer(Modifier.width(4.dp))
                        IconButton(onClick = onRepostClick) {
                            Icon(Icons.Rounded.Repeat, stringResource(R.string.cd_repost), tint = SquadTextSecondary, modifier = Modifier.size(20.dp))
                        }
                    }
                }

                Row(verticalAlignment = Alignment.CenterVertically) {
                    TextButton(onClick = { showReactionPicker = !showReactionPicker }) {
                        Text("React", color = SquadTextSecondary, style = MaterialTheme.typography.labelMedium)
                    }
                    IconButton(onClick = {
                        haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        onSave()
                    }) {
                        Icon(
                            imageVector = if (post.saved) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder,
                            contentDescription = stringResource(R.string.cd_bookmark),
                            tint = if (post.saved) SquadGold else SquadTextSecondary,
                            modifier = Modifier.size(21.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun MediaAttachmentsBlock(
    media: List<PostMedia>,
    onOpenFullScreenVideo: ((String) -> Unit)? = null
) {
    if (media.isEmpty()) return
    if (media.size == 1) {
        val m = media.first()
        if (m.isVideo) {
            Box(modifier = Modifier.fillMaxWidth()) {
                SquadMediaVideoPlayer(videoUrl = m.url)
                if (onOpenFullScreenVideo != null) {
                    Surface(
                        shape = CircleShape,
                        color = SquadCharcoal.copy(alpha = 0.72f),
                        modifier = Modifier.align(Alignment.TopEnd).padding(8.dp)
                    ) {
                        IconButton(onClick = { onOpenFullScreenVideo(m.url) }) {
                            Icon(Icons.Rounded.Fullscreen, "Full screen video", tint = SquadWhite, modifier = Modifier.size(18.dp))
                        }
                    }
                }
            }
        } else {
            AsyncImage(
                model = m.url,
                contentDescription = "Squad media",
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(4f / 3f)
                    .clip(RoundedCornerShape(16.dp))
                    .background(SquadSurfaceElevated)
            )
        }
    } else {
        val pagerState = rememberPagerState(pageCount = { media.size })
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            HorizontalPager(
                state = pagerState,
                modifier = Modifier.fillMaxWidth()
            ) { page ->
                val m = media[page]
                if (m.isVideo) {
                    Box(modifier = Modifier.fillMaxWidth()) {
                        SquadMediaVideoPlayer(videoUrl = m.url)
                        if (onOpenFullScreenVideo != null) {
                            Surface(
                                shape = CircleShape,
                                color = SquadCharcoal.copy(alpha = 0.72f),
                                modifier = Modifier.align(Alignment.TopEnd).padding(8.dp)
                            ) {
                                IconButton(onClick = { onOpenFullScreenVideo(m.url) }) {
                                    Icon(Icons.Rounded.Fullscreen, "Full screen video", tint = SquadWhite, modifier = Modifier.size(18.dp))
                                }
                            }
                        }
                    }
                } else {
                    AsyncImage(
                        model = m.url,
                        contentDescription = "Squad photo ${page + 1}",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .fillMaxWidth()
                            .aspectRatio(4f / 3f)
                            .clip(RoundedCornerShape(16.dp))
                            .background(SquadSurfaceElevated)
                    )
                }
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically
            ) {
                repeat(media.size) { index ->
                    val active = pagerState.currentPage == index
                    Box(
                        modifier = Modifier
                            .padding(horizontal = 3.dp)
                            .size(if (active) 8.dp else 6.dp)
                            .clip(CircleShape)
                            .background(if (active) SquadGold else SquadOutline)
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun PostComposerBottomSheet(
    draft: PostDraftState,
    allPeople: List<DirectoryMember>,
    isUploadingMedia: Boolean,
    isSubmitting: Boolean,
    onDismiss: () -> Unit,
    onUpdateDraftText: (String) -> Unit,
    onPickMedia: (List<Uri>) -> Unit,
    onRemoveMedia: (String) -> Unit,
    onPublish: (String, List<String>, List<String>, Boolean) -> Unit
) {
    var content by remember(draft.text) { mutableStateOf(draft.text) }
    var isStory by remember { mutableStateOf(draft.isStory) }
    var includePoll by remember { mutableStateOf(false) }
    var showTagPicker by remember { mutableStateOf(false) }
    val selectedTagIds = remember { mutableStateListOf<String>() }
    val pollOptions = remember { mutableStateListOf("", "") }

    val mediaPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickMultipleVisualMedia(maxItems = 6)
    ) { uris ->
        if (uris.isNotEmpty()) onPickMedia(uris)
    }

    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = SquadSurface, contentColor = SquadWhite) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(if (isStory) "Create 12h Story" else "Create Squad Post", style = MaterialTheme.typography.headlineSmall, color = SquadWhite)
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Icon(Icons.Rounded.AutoAwesome, null, tint = SquadGold, modifier = Modifier.size(16.dp))
                    Text("12h Story", style = MaterialTheme.typography.labelMedium, color = SquadTextSecondary)
                    Switch(
                        checked = isStory,
                        onCheckedChange = {
                            isStory = it
                            if (it) includePoll = false
                        },
                        colors = SwitchDefaults.colors(checkedThumbColor = SquadCharcoal, checkedTrackColor = SquadGold)
                    )
                }
            }

            OutlinedTextField(
                value = content,
                onValueChange = {
                    content = it.take(3000)
                    onUpdateDraftText(content)
                },
                placeholder = { Text("Share an update with the Squad…", color = SquadTextMuted) },
                minLines = 3,
                maxLines = 6,
                colors = squadTextFieldColors(),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().testTag("composer_content_input")
            )

            if (isUploadingMedia) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    CircularProgressIndicator(modifier = Modifier.size(18.dp), color = SquadGold, strokeWidth = 2.dp)
                    Text("Uploading raw media to HRMS…", style = MaterialTheme.typography.bodySmall, color = SquadGold)
                }
            }

            if (draft.uploadedMedia.isNotEmpty()) {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    items(draft.uploadedMedia, key = { it.id }) { m ->
                        Box(modifier = Modifier.size(84.dp)) {
                            AsyncImage(
                                model = m.url,
                                contentDescription = "Uploaded media",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize().clip(RoundedCornerShape(12.dp)).background(SquadSurfaceElevated)
                            )
                            Surface(
                                shape = CircleShape,
                                color = SquadCharcoal.copy(alpha = 0.85f),
                                modifier = Modifier.align(Alignment.TopEnd)
                            ) {
                                IconButton(onClick = { onRemoveMedia(m.id) }) {
                                    Icon(Icons.Rounded.Close, "Remove", tint = SquadWhite, modifier = Modifier.size(16.dp))
                                }
                            }
                        }
                    }
                }
            }

            if (includePoll && !isStory) {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = SquadSurfaceElevated,
                    border = BorderStroke(1.dp, SquadOutlineSubtle)
                ) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("POLL OPTIONS (2–6)", style = MaterialTheme.typography.labelSmall, color = SquadGold)
                        pollOptions.forEachIndexed { idx, value ->
                            OutlinedTextField(
                                value = value,
                                onValueChange = { pollOptions[idx] = it.take(80) },
                                label = { Text("Option ${idx + 1}") },
                                singleLine = true,
                                colors = squadTextFieldColors(),
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                        if (pollOptions.size < 6) {
                            TextButton(onClick = { pollOptions.add("") }) {
                                Text("+ Add Option", color = SquadGold)
                            }
                        }
                    }
                }
            }

            if (showTagPicker && allPeople.isNotEmpty()) {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = SquadSurfaceElevated,
                    border = BorderStroke(1.dp, SquadOutlineSubtle)
                ) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("TAG COLLEAGUES (${selectedTagIds.size}/20)", style = MaterialTheme.typography.labelSmall, color = SquadGold)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(allPeople.take(40), key = { "tagpick_${it.id}" }) { person ->
                                val tagged = person.id in selectedTagIds
                                FilterChip(
                                    selected = tagged,
                                    onClick = {
                                        if (tagged) selectedTagIds.remove(person.id)
                                        else if (selectedTagIds.size < 20) selectedTagIds.add(person.id)
                                    },
                                    label = { Text(person.firstName) },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = SquadGold,
                                        selectedLabelColor = SquadCharcoal,
                                        containerColor = SquadSurface,
                                        labelColor = SquadWhite
                                    )
                                )
                            }
                        }
                    }
                }
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(
                    onClick = {
                        mediaPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo))
                    },
                    enabled = !isUploadingMedia && draft.uploadedMedia.size < 6,
                    border = BorderStroke(1.dp, SquadOutline),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = SquadWhite),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Icon(Icons.Rounded.PhotoLibrary, null, tint = SquadGold, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("Media (${draft.uploadedMedia.size}/6)")
                }

                OutlinedButton(
                    onClick = { showTagPicker = !showTagPicker },
                    border = BorderStroke(1.dp, if (showTagPicker || selectedTagIds.isNotEmpty()) SquadGold else SquadOutline),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = if (showTagPicker || selectedTagIds.isNotEmpty()) SquadGold else SquadWhite),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Icon(Icons.Rounded.AlternateEmail, null, tint = SquadGold, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(if (selectedTagIds.isEmpty()) "Tag" else "Tag (${selectedTagIds.size})")
                }

                if (!isStory) {
                    OutlinedButton(
                        onClick = { includePoll = !includePoll },
                        border = BorderStroke(1.dp, if (includePoll) SquadGold else SquadOutline),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = if (includePoll) SquadGold else SquadWhite),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(Icons.Rounded.Poll, null, tint = SquadGold, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(4.dp))
                        Text("Poll")
                    }
                }
            }

            val validOpts = pollOptions.map { it.trim() }.filter { it.isNotEmpty() }.distinct()
            val canSubmit = !isSubmitting && !isUploadingMedia &&
                (content.isNotBlank() || draft.uploadedMedia.isNotEmpty() || (includePoll && validOpts.size >= 2))

            Button(
                onClick = {
                    onPublish(
                        content,
                        if (includePoll && !isStory) validOpts else emptyList(),
                        selectedTagIds.toList(),
                        isStory
                    )
                },
                enabled = canSubmit,
                colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal),
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth().height(52.dp).testTag("composer_publish_button")
            ) {
                if (isSubmitting) CircularProgressIndicator(Modifier.size(20.dp), color = SquadCharcoal, strokeWidth = 2.dp)
                else Text(if (isStory) "Publish Story" else "Publish to Squad", fontWeight = FontWeight.Bold)
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun CommentsBottomSheet(
    post: SquadPost,
    peopleById: Map<String, DirectoryMember>,
    isSubmitting: Boolean,
    onDismiss: () -> Unit,
    onSendComment: (String, String?) -> Unit
) {
    var commentText by remember { mutableStateOf("") }
    var replyingToId by remember { mutableStateOf<String?>(null) }
    val replyingToComment = post.comments.find { it.id == replyingToId }

    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = SquadSurface, contentColor = SquadWhite) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 20.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text("Comments (${post.comments.size})", style = MaterialTheme.typography.headlineSmall, color = SquadWhite)

            if (post.comments.isEmpty()) {
                Text("No comments yet. Be the first to reply.", style = MaterialTheme.typography.bodyMedium, color = SquadTextSecondary)
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxWidth().height(250.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    items(post.comments, key = { it.id }) { c ->
                        val author = peopleById[c.authorId]
                        val parent = c.replyTo?.let { pid -> post.comments.find { it.id == pid } }
                        Row(
                            modifier = Modifier.padding(start = if (c.replyTo != null) 20.dp else 0.dp),
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            verticalAlignment = Alignment.Top
                        ) {
                            MemberAvatar(author?.photo, author?.name ?: "Member", size = 34.dp)
                            Surface(
                                shape = RoundedCornerShape(14.dp),
                                color = SquadSurfaceElevated,
                                modifier = Modifier.weight(1f)
                            ) {
                                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(author?.name ?: "Member", style = MaterialTheme.typography.labelLarge, color = SquadWhite)
                                        Text(c.createdAt.take(10), style = MaterialTheme.typography.labelSmall, color = SquadTextMuted)
                                    }
                                    if (parent != null) {
                                        val parentAuthor = peopleById[parent.authorId]?.firstName ?: "comment"
                                        Text("Replying to $parentAuthor", style = MaterialTheme.typography.labelSmall, color = SquadGold)
                                    }
                                    Text(c.text, style = MaterialTheme.typography.bodyMedium, color = SquadTextSecondary)
                                    TextButton(
                                        onClick = { replyingToId = c.id },
                                        contentPadding = PaddingValues(0.dp)
                                    ) {
                                        Icon(Icons.AutoMirrored.Rounded.Reply, null, tint = SquadGold, modifier = Modifier.size(14.dp))
                                        Spacer(Modifier.width(4.dp))
                                        Text("Reply", style = MaterialTheme.typography.labelSmall, color = SquadGold)
                                    }
                                }
                            }
                        }
                    }
                }
            }

            if (replyingToComment != null) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Replying to ${peopleById[replyingToComment.authorId]?.firstName ?: "member"}",
                        style = MaterialTheme.typography.labelSmall,
                        color = SquadGold
                    )
                    IconButton(onClick = { replyingToId = null }) {
                        Icon(Icons.Rounded.Close, "Cancel reply", tint = SquadTextMuted, modifier = Modifier.size(16.dp))
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(
                    value = commentText,
                    onValueChange = { commentText = it.take(1000) },
                    placeholder = { Text("Write a comment…", color = SquadTextMuted) },
                    singleLine = true,
                    colors = squadTextFieldColors(),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1f)
                )
                Surface(shape = CircleShape, color = SquadGold) {
                    IconButton(
                        onClick = {
                            if (commentText.isNotBlank()) {
                                onSendComment(commentText, replyingToId)
                                commentText = ""
                                replyingToId = null
                            }
                        },
                        enabled = !isSubmitting && commentText.isNotBlank()
                    ) {
                        Icon(Icons.AutoMirrored.Rounded.Send, "Send", tint = SquadCharcoal)
                    }
                }
            }
        }
    }
}

@Composable
private fun RepostDialog(
    isSubmitting: Boolean,
    onDismiss: () -> Unit,
    onConfirm: (String) -> Unit
) {
    var caption by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = SquadSurface,
        titleContentColor = SquadWhite,
        textContentColor = SquadTextSecondary,
        title = { Text("Repost to Squad Feed") },
        text = {
            OutlinedTextField(
                value = caption,
                onValueChange = { caption = it.take(3000) },
                label = { Text("Add a caption (optional)") },
                minLines = 2,
                colors = squadTextFieldColors(),
                modifier = Modifier.fillMaxWidth()
            )
        },
        confirmButton = {
            Button(
                onClick = { onConfirm(caption) },
                enabled = !isSubmitting,
                colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal)
            ) { Text("Repost", fontWeight = FontWeight.Bold) }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = SquadTextSecondary) }
        }
    )
}

@Composable
private fun EditPostDialog(
    initialText: String,
    isSubmitting: Boolean,
    onDismiss: () -> Unit,
    onSave: (String) -> Unit
) {
    var text by remember { mutableStateOf(initialText) }
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = SquadSurface,
        titleContentColor = SquadWhite,
        textContentColor = SquadTextSecondary,
        title = { Text("Edit Post") },
        text = {
            OutlinedTextField(
                value = text,
                onValueChange = { text = it.take(3000) },
                minLines = 3,
                colors = squadTextFieldColors(),
                modifier = Modifier.fillMaxWidth()
            )
        },
        confirmButton = {
            Button(
                onClick = { onSave(text) },
                enabled = !isSubmitting && text.isNotBlank(),
                colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal)
            ) { Text("Save", fontWeight = FontWeight.Bold) }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = SquadTextSecondary) }
        }
    )
}

@Composable
private fun StoryViewerDialog(
    story: SquadPost,
    author: DirectoryMember?,
    onDismiss: () -> Unit
) {
    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Surface(
            modifier = Modifier.fillMaxWidth().padding(20.dp),
            shape = RoundedCornerShape(24.dp),
            color = SquadSurface,
            border = BorderStroke(1.dp, SquadGold.copy(alpha = 0.5f))
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        MemberAvatar(author?.photo, author?.name ?: "Member", size = 38.dp, highlightBorderColor = SquadGold)
                        Column {
                            Text(author?.name ?: "Squad Story", style = MaterialTheme.typography.titleSmall, color = SquadWhite)
                            Text("12h Story", style = MaterialTheme.typography.labelSmall, color = SquadGold)
                        }
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Rounded.Close, stringResource(R.string.cd_close), tint = SquadWhite)
                    }
                }
                val legacyImg = remember(story.image) { DataUriHelper.toCoilImageModel(story.image) }
                if (legacyImg != null) {
                    AsyncImage(
                        model = legacyImg,
                        contentDescription = "Story image",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxWidth().aspectRatio(3f / 4f).clip(RoundedCornerShape(16.dp))
                    )
                }
                MediaAttachmentsBlock(story.media)
                if (story.text.isNotBlank()) {
                    Text(story.text, style = MaterialTheme.typography.bodyLarge, color = SquadWhite)
                }
            }
        }
    }
}

@Composable
private fun FeedSkeletonList() {
    LazyColumn(contentPadding = PaddingValues(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        items(3) {
            Surface(shape = RoundedCornerShape(20.dp), color = SquadSurface, modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        ShimmerBlock(modifier = Modifier.size(44.dp), cornerRadius = 22.dp)
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            ShimmerBlock(modifier = Modifier.width(140.dp).height(14.dp), cornerRadius = 6.dp)
                            ShimmerBlock(modifier = Modifier.width(90.dp).height(10.dp), cornerRadius = 6.dp)
                        }
                    }
                    ShimmerBlock(modifier = Modifier.fillMaxWidth().height(16.dp), cornerRadius = 6.dp)
                    ShimmerBlock(modifier = Modifier.fillMaxWidth().aspectRatio(16f / 9f), cornerRadius = 16.dp)
                }
            }
        }
    }
}
