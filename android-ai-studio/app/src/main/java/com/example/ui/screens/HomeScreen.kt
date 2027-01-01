package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.automirrored.rounded.OpenInNew
import androidx.compose.material.icons.rounded.AccountBalance
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.Cake
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.ChatBubbleOutline
import androidx.compose.material.icons.rounded.Devices
import androidx.compose.material.icons.rounded.EventAvailable
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.HealthAndSafety
import androidx.compose.material.icons.rounded.PlayCircleOutline
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.SupportAgent
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material.icons.rounded.WorkHistory
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import coil.request.ImageRequest
import com.example.R
import com.example.data.model.AdminAnnouncement
import com.example.data.model.DirectoryMember
import com.example.data.model.SquadPost
import com.example.ui.components.MemberAvatar
import com.example.ui.components.ShimmerBlock
import com.example.ui.components.SquadCameraButton
import com.example.ui.components.SquadErrorState
import com.example.ui.components.SquadHeaderBar
import com.example.ui.components.SquadSectionHeader
import com.example.ui.components.StatusPill
import com.example.ui.components.floatingNavBottomPadding
import com.example.ui.navigation.Routes
import com.example.ui.state.ShreyasUiState
import com.example.ui.theme.DisplayFontFamily
import com.example.ui.theme.SquadCelebration
import com.example.ui.theme.SquadCharcoal
import com.example.ui.theme.SquadGold
import com.example.ui.theme.SquadGoldMuted
import com.example.ui.theme.SquadOutlineSubtle
import com.example.ui.theme.SquadSurface
import com.example.ui.theme.SquadSurfaceElevated
import com.example.ui.theme.SquadTextMuted
import com.example.ui.theme.SquadTextSecondary
import com.example.ui.theme.SquadWhite
import com.example.util.DataUriHelper
import com.example.util.PayslipPdfGenerator
import java.util.Locale

private data class QuickShortcut(
    val label: String,
    val icon: ImageVector,
    val route: String
)

private val HomeQuickShortcuts = listOf(
    QuickShortcut("Rewards", Icons.Rounded.Badge, Routes.REWARDS),
    QuickShortcut("Speak Up", Icons.Rounded.SupportAgent, Routes.SPEAK_UP),
    QuickShortcut("Shreyas DNA", Icons.Rounded.HealthAndSafety, Routes.DNA),
    QuickShortcut("Careers", Icons.Rounded.FolderOpen, Routes.CAREERS),
    QuickShortcut("Payslips", Icons.Rounded.ReceiptLong, Routes.PAYSLIPS),
    QuickShortcut("Leave", Icons.Rounded.EventAvailable, Routes.LEAVE_REQUESTS),
    QuickShortcut("Claims", Icons.Rounded.Badge, Routes.REIMBURSEMENTS),
    QuickShortcut("Insurance", Icons.Rounded.HealthAndSafety, Routes.INSURANCE),
    QuickShortcut("Documents", Icons.Rounded.FolderOpen, Routes.DOCUMENTS),
    QuickShortcut("Bank", Icons.Rounded.AccountBalance, Routes.BANK_DETAILS),
    QuickShortcut("Assets", Icons.Rounded.Devices, Routes.ASSETS),
    QuickShortcut("HR Help", Icons.Rounded.SupportAgent, Routes.HR_REQUESTS)
)

private data class HrUpdateEntry(
    val id: String,
    val title: String,
    val subtitle: String,
    val remark: String,
    val status: String,
    val sortDate: String,
    val route: String
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(
    uiState: ShreyasUiState,
    onRefresh: () -> Unit,
    onOpenNotifications: () -> Unit,
    onOpenMenu: () -> Unit,
    onUpdatePhotoClick: () -> Unit,
    onNavigateRoute: (String) -> Unit,
    onNavigateTarget: (String, String) -> Unit,
    onOpenMemberProfile: (String) -> Unit,
    onCreateEphemeralStory: (String, android.net.Uri?, () -> Unit) -> Unit,
    onOpenExternalLink: (String) -> Unit
) {
    val context = LocalContext.current
    val employee = uiState.activeEmployee
    var previewAnnouncement by remember { mutableStateOf<AdminAnnouncement?>(null) }
    var showStoryComposerSheet by remember { mutableStateOf(false) }

    // Real HRMS data derivations (each optional section hides automatically when empty)
    val announcements = remember(uiState.squad.announcements) {
        uiState.activeAnnouncements
    }

    val celebrations = remember(uiState.squad.people) {
        uiState.squad.people.filter { it.birthday || it.anniversary }
    }

    val activeStories = uiState.activeStories

    val trendingPosts = remember(uiState.squad.posts, uiState.squad.people) {
        uiState.adminFeedPosts
            .sortedWith(
                compareByDescending<SquadPost> { post ->
                    post.likes + (post.comments.size * 2) + post.reactions.values.sum() +
                        if (post.pinned || post.official) 5 else 0
                }.thenByDescending { it.createdAt }
            )
            .take(4)
    }

    val importantHrUpdates = remember(uiState.workspace?.employeeRequests, uiState.workspace?.reimbursements) {
        val ws = uiState.workspace
        if (ws == null) {
            emptyList()
        } else {
            val reqUpdates = ws.employeeRequests.map { req ->
                val (title, route) = when (req.requestType) {
                    "leave" -> (req.leaveType.ifBlank { "Leave Request" }) to Routes.LEAVE_REQUESTS
                    "bank-update" -> "Bank Details Update" to Routes.BANK_DETAILS
                    else -> (req.subject.ifBlank { "General HR Request" }) to Routes.HR_REQUESTS
                }
                val meta = when {
                    req.requestType == "leave" && req.leaveFromDate.isNotBlank() ->
                        "${req.leaveFromDate} → ${req.leaveToDate}"
                    req.targetTeam.isNotBlank() ->
                        "${req.targetTeam} • ${req.createdAt.take(10)}"
                    else -> req.createdAt.take(10)
                }
                HrUpdateEntry(
                    id = req.id,
                    title = title,
                    subtitle = meta.trim(' ', '•'),
                    remark = req.reviewRemarks,
                    status = req.status,
                    sortDate = req.reviewedAt.ifBlank { req.createdAt },
                    route = route
                )
            }
            val reimbUpdates = ws.reimbursements.map { claim ->
                HrUpdateEntry(
                    id = claim.id,
                    title = "${claim.type} • ${PayslipPdfGenerator.formatInr(claim.amount)}",
                    subtitle = claim.eventName.ifBlank { claim.expenseDateTime.take(10) },
                    remark = claim.reviewRemarks,
                    status = claim.status,
                    sortDate = claim.reviewedAt.ifBlank { claim.createdAt },
                    route = Routes.REIMBURSEMENTS
                )
            }
            (reqUpdates + reimbUpdates)
                .sortedByDescending { it.sortDate }
                .take(3)
        }
    }

    // Strictly authenticated employee's own photograph (keyed per employeeId to prevent stale cache bleed)
    val authenticatedPhotoRaw = uiState.authenticatedEmployeePhoto
    val heroImageRequest = remember(uiState.currentEmployeeId, authenticatedPhotoRaw) {
        val model = DataUriHelper.toCoilImageModel(authenticatedPhotoRaw)
        if (model != null) {
            val cacheKey = "auth_hero_${uiState.currentEmployeeId}_${authenticatedPhotoRaw.hashCode()}"
            ImageRequest.Builder(context)
                .data(model)
                .memoryCacheKey(cacheKey)
                .crossfade(true)
                .build()
        } else {
            null
        }
    }

    val rawFirstName = employee?.firstName?.ifBlank {
        uiState.session?.displayName?.substringBefore(" ")
    }?.trim().orEmpty().ifBlank { "Member" }

    val displayFirstName = remember(rawFirstName) {
        if (rawFirstName == rawFirstName.lowercase(Locale.getDefault()) ||
            rawFirstName == rawFirstName.uppercase(Locale.getDefault())
        ) {
            rawFirstName.lowercase(Locale.getDefault())
                .replaceFirstChar { it.titlecase(Locale.getDefault()) }
        } else {
            rawFirstName
        }
    }

    val initials = remember(employee?.fullName, displayFirstName) {
        (employee?.fullName ?: displayFirstName)
            .split(" ")
            .filter { it.isNotBlank() }
            .take(2)
            .joinToString("") { it.first().uppercase() }
            .ifBlank { "SS" }
    }

    val bottomClearance = floatingNavBottomPadding(extraBottom = 20.dp)

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxSize()
            .background(SquadCharcoal)
    ) {
        // Preserved 70% viewport full-bleed hero height & proportions
        val heroHeight = (maxHeight * 0.70f).coerceAtLeast(420.dp)

        PullToRefreshBox(
            isRefreshing = uiState.isWorkspaceLoading && uiState.workspace != null,
            onRefresh = onRefresh,
            modifier = Modifier.fillMaxSize()
        ) {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .testTag("home_scroll_list"),
                contentPadding = PaddingValues(bottom = bottomClearance)
            ) {
                // 70% Viewport Borderless Employee Hero (Preserved full-bleed size & proportions)
                item(key = "hero_section") {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(heroHeight)
                            .testTag("home_hero_container")
                    ) {
                        if (heroImageRequest != null) {
                            AsyncImage(
                                model = heroImageRequest,
                                contentDescription = employee?.fullName ?: "Authenticated employee portrait",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize()
                            )
                        } else {
                            // Branded initial-based editorial canvas when employee has not uploaded a photo yet
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(
                                        Brush.radialGradient(
                                            colors = listOf(
                                                SquadGold.copy(alpha = 0.22f),
                                                SquadSurface,
                                                SquadCharcoal
                                            )
                                        )
                                    ),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = initials,
                                    style = MaterialTheme.typography.displayLarge.copy(
                                        fontFamily = DisplayFontFamily,
                                        fontWeight = FontWeight.ExtraBold,
                                        fontSize = 116.sp,
                                        letterSpacing = 6.sp
                                    ),
                                    color = SquadGold.copy(alpha = 0.24f)
                                )
                            }
                        }

                        // Top atmospheric scrim for crisp header contrast
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(132.dp)
                                .align(Alignment.TopCenter)
                                .background(
                                    Brush.verticalGradient(
                                        listOf(
                                            SquadCharcoal.copy(alpha = 0.84f),
                                            SquadCharcoal.copy(alpha = 0.36f),
                                            Color.Transparent
                                        )
                                    )
                                )
                        )

                        // Bottom editorial fade merging cleanly into SquadCharcoal
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(heroHeight * 0.56f)
                                .align(Alignment.BottomCenter)
                                .background(
                                    Brush.verticalGradient(
                                        0.0f to Color.Transparent,
                                        0.38f to SquadCharcoal.copy(alpha = 0.56f),
                                        0.76f to SquadCharcoal.copy(alpha = 0.92f),
                                        1.0f to SquadCharcoal
                                    )
                                )
                        )

                        // Unified Floating Header Overlay
                        SquadHeaderBar(
                            unreadCount = uiState.unreadNotificationsCount,
                            onOpenNotifications = onOpenNotifications,
                            onOpenMenu = onOpenMenu,
                            overlayOnPhoto = true,
                            notificationsTag = "header_notifications_button",
                            menuTag = "header_menu_button",
                            modifier = Modifier
                                .statusBarsPadding()
                                .align(Alignment.TopCenter)
                        )

                        // Bottom Editorial Identity ("Hola, [First Name]!") + Refined Camera Button
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .align(Alignment.BottomStart)
                                .padding(start = 20.dp, end = 20.dp, bottom = 20.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.Bottom
                        ) {
                            Column(
                                modifier = Modifier.weight(1f),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                if (employee == null && uiState.isWorkspaceLoading) {
                                    ShimmerBlock(
                                        modifier = Modifier
                                            .fillMaxWidth(0.75f)
                                            .height(48.dp)
                                    )
                                } else {
                                    val greetingPrefix = stringResource(R.string.home_greeting_prefix)
                                    val editorialShadow = Shadow(
                                        color = SquadCharcoal.copy(alpha = 0.72f),
                                        offset = Offset(0f, 3f),
                                        blurRadius = 10f
                                    )
                                    Text(
                                        text = buildAnnotatedString {
                                            withStyle(
                                                SpanStyle(
                                                    fontFamily = DisplayFontFamily,
                                                    fontWeight = FontWeight.Medium,
                                                    color = SquadWhite.copy(alpha = 0.92f)
                                                )
                                            ) {
                                                append("$greetingPrefix ")
                                            }
                                            withStyle(
                                                SpanStyle(
                                                    fontFamily = DisplayFontFamily,
                                                    fontWeight = FontWeight.Bold,
                                                    color = SquadWhite
                                                )
                                            ) {
                                                append("$displayFirstName!")
                                            }
                                        },
                                        style = MaterialTheme.typography.displayLarge.copy(
                                            fontFamily = DisplayFontFamily,
                                            fontSize = 42.sp,
                                            lineHeight = 46.sp,
                                            letterSpacing = (-1.1).sp,
                                            shadow = editorialShadow
                                        ),
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.testTag("home_employee_first_name")
                                    )
                                }

                                val roleLine = listOfNotNull(
                                    employee?.designation?.takeIf { it.isNotBlank() },
                                    employee?.department?.takeIf { it.isNotBlank() }
                                ).joinToString(" · ")
                                if (roleLine.isNotBlank()) {
                                    Text(
                                        text = roleLine,
                                        style = MaterialTheme.typography.titleMedium.copy(
                                            fontWeight = FontWeight.Medium,
                                            letterSpacing = 0.1.sp
                                        ),
                                        color = SquadGold,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }

                            Spacer(Modifier.width(14.dp))

                            SquadCameraButton(
                                isUploading = uiState.isUploadingPhoto,
                                onClick = onUpdatePhotoClick,
                                testTag = "home_camera_button"
                            )
                        }
                    }
                }

                // Error banner if workspace sync failed
                if (!uiState.workspaceError.isNullOrBlank()) {
                    item(key = "workspace_error") {
                        Box(modifier = Modifier.padding(start = 20.dp, end = 20.dp, top = 8.dp, bottom = 4.dp)) {
                            SquadErrorState(
                                message = uiState.workspaceError,
                                onRetry = onRefresh,
                                title = "Unable to sync workspace"
                            )
                        }
                    }
                }

                // 0. Squad Stories — 12h ephemeral stories right below the preserved 70% hero
                item(key = "home_stories_section") {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 12.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        SquadSectionHeader(
                            title = "Squad Stories",
                            subtitle = "Disappears after 12 hours",
                            actionLabel = if (activeStories.isNotEmpty()) "View All" else "Share",
                            onAction = {
                                if (activeStories.isNotEmpty()) {
                                    onNavigateRoute(Routes.stories(activeStories.first().id))
                                } else {
                                    showStoryComposerSheet = true
                                }
                            }
                        )
                        LazyRow(
                            contentPadding = PaddingValues(horizontal = 20.dp),
                            horizontalArrangement = Arrangement.spacedBy(14.dp),
                            modifier = Modifier.testTag("home_stories_row")
                        ) {
                            item(key = "home_add_story") {
                                Column(
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(6.dp),
                                    modifier = Modifier
                                        .width(72.dp)
                                        .clickable { showStoryComposerSheet = true }
                                        .testTag("home_add_story_button")
                                ) {
                                    Box(contentAlignment = Alignment.BottomEnd) {
                                        MemberAvatar(
                                            photoUrl = uiState.authenticatedEmployeePhoto,
                                            fullName = employee?.fullName ?: displayFirstName,
                                            size = 64.dp,
                                            highlightBorderColor = SquadOutlineSubtle
                                        )
                                        Surface(
                                            shape = CircleShape,
                                            color = SquadGold,
                                            border = BorderStroke(2.dp, SquadCharcoal),
                                            modifier = Modifier.size(22.dp)
                                        ) {
                                            Box(contentAlignment = Alignment.Center) {
                                                Icon(
                                                    imageVector = Icons.Rounded.Add,
                                                    contentDescription = "Add 12h story",
                                                    tint = SquadCharcoal,
                                                    modifier = Modifier.size(14.dp)
                                                )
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

                            items(activeStories, key = { "home_story_${it.id}" }) { story ->
                                val member = uiState.peopleById[story.authorId]
                                val sName = story.authorName.ifBlank { member?.firstName ?: "Story" }
                                val sPhoto = story.authorPhoto.ifBlank { member?.photo.orEmpty() }.takeIf { it.isNotBlank() }
                                Column(
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(6.dp),
                                    modifier = Modifier
                                        .width(72.dp)
                                        .clickable { onNavigateRoute(Routes.stories(story.id)) }
                                        .testTag("home_story_item_${story.id}")
                                ) {
                                    MemberAvatar(
                                        photoUrl = sPhoto,
                                        fullName = sName,
                                        size = 64.dp,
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

                // 1. Quick Access — Compact HR service shortcuts (no stat blocks)
                item(key = "quick_access_section") {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 20.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        SquadSectionHeader(title = "Quick Access")
                        LazyRow(
                            contentPadding = PaddingValues(horizontal = 20.dp),
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.testTag("home_quick_access_row")
                        ) {
                            items(HomeQuickShortcuts, key = { "qa_${it.route}" }) { shortcut ->
                                CompactQuickAccessChip(
                                    shortcut = shortcut,
                                    onClick = { onNavigateRoute(shortcut.route) }
                                )
                            }
                        }
                    }
                }

                // 2. What's Happening — Company announcements (hidden when none available)
                if (announcements.isNotEmpty()) {
                    item(key = "whats_happening_header") {
                        SquadSectionHeader(
                            title = "What's Happening",
                            subtitle = "Company updates & announcements",
                            modifier = Modifier.padding(top = 22.dp, bottom = 10.dp)
                        )
                    }
                    items(announcements, key = { "ann_${it.id}" }) { ann ->
                        HomeAnnouncementCard(
                            announcement = ann,
                            onOpen = {
                                when {
                                    ann.route.isNotBlank() && !ann.route.equals("announcement", ignoreCase = true) ->
                                        onNavigateRoute(mapServerRoute(ann.route))
                                    ann.link.isNotBlank() ->
                                        onOpenExternalLink(ann.link)
                                    else -> previewAnnouncement = ann
                                }
                            }
                        )
                    }
                }

                // 3. Squad Celebrations — Birthdays & work anniversaries (hidden when none today)
                if (celebrations.isNotEmpty()) {
                    item(key = "celebrations_section") {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 22.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            SquadSectionHeader(
                                title = "Squad Celebrations",
                                subtitle = "${celebrations.size} celebrating today",
                                actionLabel = "Directory",
                                onAction = { onNavigateRoute(Routes.DIRECTORY) }
                            )
                            LazyRow(
                                contentPadding = PaddingValues(horizontal = 20.dp),
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                modifier = Modifier.testTag("home_celebrations_row")
                            ) {
                                items(celebrations, key = { "cel_${it.id}" }) { member ->
                                    MilestonePillCard(
                                        member = member,
                                        onClick = { onOpenMemberProfile(member.id) }
                                    )
                                }
                            }
                        }
                    }
                }

                // 4. Trending on Feed — Recent popular posts (hidden when no feed posts exist)
                if (trendingPosts.isNotEmpty()) {
                    item(key = "trending_feed_header") {
                        val firstStory = uiState.squad.posts.firstOrNull { it.isStoryItem }
                        SquadSectionHeader(
                            title = "Trending on Feed",
                            actionLabel = if (firstStory != null) "Stories" else "Open Feed",
                            onAction = {
                                if (firstStory != null) {
                                    onNavigateRoute(Routes.stories(firstStory.id))
                                } else {
                                    onNavigateRoute(Routes.FEED)
                                }
                            },
                            modifier = Modifier.padding(top = 22.dp, bottom = 6.dp)
                        )
                    }
                    items(trendingPosts, key = { "trend_${it.id}" }) { post ->
                        TrendingFeedCard(
                            post = post,
                            author = uiState.peopleById[post.authorId],
                            onClick = { onNavigateTarget("feed", post.id) }
                        )
                    }
                }

                // 5. Important HR Request Updates — Compact live status rows (hidden when empty)
                if (importantHrUpdates.isNotEmpty()) {
                    item(key = "hr_updates_section") {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 22.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            SquadSectionHeader(
                                title = "HR Request Updates",
                                subtitle = "Latest status on your requests"
                            )
                            Surface(
                                shape = RoundedCornerShape(20.dp),
                                color = SquadSurface,
                                border = BorderStroke(1.dp, SquadOutlineSubtle),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 20.dp)
                                    .testTag("home_hr_updates_card")
                            ) {
                                Column {
                                    importantHrUpdates.forEachIndexed { idx, item ->
                                        HrUpdateRow(
                                            entry = item,
                                            onClick = { onNavigateTarget(item.route, item.id) }
                                        )
                                        if (idx < importantHrUpdates.lastIndex) {
                                            HorizontalDivider(
                                                color = SquadOutlineSubtle,
                                                modifier = Modifier.padding(horizontal = 16.dp)
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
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

    val activePreview = previewAnnouncement
    if (activePreview != null) {
        AdminAnnouncementDialog(
            announcement = activePreview,
            onDismiss = { previewAnnouncement = null },
            onNavigateRoute = { serverRoute ->
                previewAnnouncement = null
                onNavigateRoute(mapServerRoute(serverRoute))
            },
            onOpenExternalLink = { link ->
                previewAnnouncement = null
                onOpenExternalLink(link)
            }
        )
    }
}

@Composable
private fun CompactQuickAccessChip(
    shortcut: QuickShortcut,
    onClick: () -> Unit
) {
    Surface(
        modifier = Modifier
            .height(52.dp)
            .clip(RoundedCornerShape(16.dp))
            .clickable(onClick = onClick)
            .testTag("home_quick_${shortcut.route}"),
        shape = RoundedCornerShape(16.dp),
        color = SquadSurface,
        border = BorderStroke(1.dp, SquadOutlineSubtle)
    ) {
        Row(
            modifier = Modifier.padding(start = 10.dp, end = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = SquadGoldMuted,
                modifier = Modifier.size(32.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = shortcut.icon,
                        contentDescription = null,
                        tint = SquadGold,
                        modifier = Modifier.size(17.dp)
                    )
                }
            }
            Text(
                text = shortcut.label,
                style = MaterialTheme.typography.titleSmall,
                color = SquadWhite,
                maxLines = 1
            )
        }
    }
}

@Composable
private fun HomeAnnouncementCard(
    announcement: AdminAnnouncement,
    onOpen: () -> Unit
) {
    val imageModel = remember(announcement.image) { DataUriHelper.toCoilImageModel(announcement.image) }
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp, vertical = 5.dp)
            .clip(RoundedCornerShape(20.dp))
            .clickable(onClick = onOpen)
            .testTag("home_announcement_${announcement.id}"),
        shape = RoundedCornerShape(20.dp),
        color = SquadSurface,
        border = BorderStroke(1.dp, if (announcement.pinned) SquadGold.copy(alpha = 0.45f) else SquadOutlineSubtle)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(Icons.Rounded.Campaign, null, tint = SquadGold, modifier = Modifier.size(16.dp))
                Text(
                    text = if (announcement.pinned) "PINNED UPDATE" else "COMPANY ANNOUNCEMENT",
                    style = MaterialTheme.typography.labelSmall,
                    color = SquadGold
                )
            }
            if (imageModel != null) {
                AsyncImage(
                    model = imageModel,
                    contentDescription = announcement.title,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .fillMaxWidth()
                        .aspectRatio(16f / 9f)
                        .clip(RoundedCornerShape(14.dp))
                )
            }
            if (announcement.title.isNotBlank()) {
                Text(
                    text = announcement.title,
                    style = MaterialTheme.typography.titleMedium,
                    color = SquadWhite,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }
            if (announcement.text.isNotBlank()) {
                Text(
                    text = announcement.text,
                    style = MaterialTheme.typography.bodyMedium,
                    color = SquadTextSecondary,
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis
                )
            }
            if (announcement.route.isNotBlank() || announcement.link.isNotBlank()) {
                TextButton(onClick = onOpen, contentPadding = PaddingValues(0.dp)) {
                    Text(
                        text = if (announcement.route.isNotBlank() && !announcement.route.equals("announcement", true)) {
                            "View Details"
                        } else {
                            "Open Link"
                        },
                        style = MaterialTheme.typography.labelLarge,
                        color = SquadGold
                    )
                    Spacer(Modifier.width(4.dp))
                    Icon(
                        imageVector = if (announcement.link.isNotBlank()) Icons.AutoMirrored.Rounded.OpenInNew else Icons.AutoMirrored.Rounded.ArrowForward,
                        contentDescription = null,
                        tint = SquadGold,
                        modifier = Modifier.size(15.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun TrendingFeedCard(
    post: SquadPost,
    author: DirectoryMember?,
    onClick: () -> Unit
) {
    val mediaModel = remember(post.image, post.media) {
        post.media.firstOrNull { !it.isVideo }?.url?.takeIf { it.isNotBlank() }
            ?: DataUriHelper.toCoilImageModel(post.image)
    }
    val authorName = if (post.official) "Shreyas Squad" else author?.name?.ifBlank { "Squad Member" } ?: "Squad Member"
    val totalEngagement = post.likes + post.reactions.values.sum()

    Surface(
        shape = RoundedCornerShape(20.dp),
        color = SquadSurface,
        border = BorderStroke(1.dp, if (post.pinned || post.official) SquadGold.copy(alpha = 0.35f) else SquadOutlineSubtle),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp, vertical = 5.dp)
            .clip(RoundedCornerShape(20.dp))
            .clickable(onClick = onClick)
            .testTag("home_feed_highlight_${post.id}")
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            val tPhoto = post.authorPhoto.ifBlank { author?.photo.orEmpty() }.takeIf { it.isNotBlank() }
            val tName = post.authorName.ifBlank { authorName }
            val tHandle = post.authorUsername.ifBlank { author?.displayHandle.orEmpty().ifBlank { if (post.official) "shreyassquad" else "" } }.removePrefix("@")
            MemberAvatar(
                photoUrl = tPhoto,
                fullName = tName,
                size = 44.dp,
                highlightBorderColor = SquadGold
            )
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    Text(
                        text = tName,
                        style = MaterialTheme.typography.titleSmall,
                        color = SquadWhite,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false)
                    )
                    Icon(
                        imageVector = Icons.Rounded.Verified,
                        contentDescription = "Admin",
                        tint = SquadGold,
                        modifier = Modifier.size(14.dp)
                    )
                    if (tHandle.isNotBlank()) {
                        Text(
                            text = "@$tHandle",
                            style = MaterialTheme.typography.labelSmall,
                            color = SquadTextMuted,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                Text(
                    text = post.text.ifBlank {
                        when {
                            post.hasVideo -> "Shared a video update"
                            post.options.size >= 2 -> "Started a Squad poll"
                            else -> "Shared a photo update"
                        }
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = SquadTextSecondary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(Icons.Rounded.Favorite, null, tint = SquadGold, modifier = Modifier.size(13.dp))
                        Text(totalEngagement.toString(), style = MaterialTheme.typography.labelSmall, color = SquadTextMuted)
                    }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(Icons.Rounded.ChatBubbleOutline, null, tint = SquadTextMuted, modifier = Modifier.size(13.dp))
                        Text(post.comments.size.toString(), style = MaterialTheme.typography.labelSmall, color = SquadTextMuted)
                    }
                    if (post.hasVideo) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Icon(Icons.Rounded.PlayCircleOutline, null, tint = SquadGold, modifier = Modifier.size(13.dp))
                            Text("Video", style = MaterialTheme.typography.labelSmall, color = SquadGold)
                        }
                    }
                }
            }
            if (mediaModel != null) {
                AsyncImage(
                    model = mediaModel,
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(60.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(SquadSurfaceElevated)
                )
            }
        }
    }
}

@Composable
private fun HrUpdateRow(
    entry: HrUpdateEntry,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 14.dp)
            .testTag("home_hr_update_${entry.id}"),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            Text(
                text = entry.title,
                style = MaterialTheme.typography.titleSmall,
                color = SquadWhite,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            if (entry.subtitle.isNotBlank()) {
                Text(
                    text = entry.subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = SquadTextSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            if (entry.remark.isNotBlank()) {
                Text(
                    text = "HR: ${entry.remark}",
                    style = MaterialTheme.typography.labelSmall,
                    color = SquadGold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
        StatusPill(status = entry.status)
    }
}

@Composable
private fun MilestonePillCard(
    member: DirectoryMember,
    onClick: () -> Unit
) {
    val badgeText = when {
        member.birthday && member.anniversary -> "Birthday & Anniversary"
        member.birthday -> "Birthday Today"
        else -> "Work Anniversary"
    }
    val accent = if (member.birthday) SquadGold else SquadCelebration

    Surface(
        modifier = Modifier
            .clip(RoundedCornerShape(20.dp))
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(20.dp),
        color = SquadSurface,
        border = BorderStroke(1.dp, accent.copy(alpha = 0.42f))
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            MemberAvatar(
                photoUrl = member.photo,
                fullName = member.name,
                size = 46.dp,
                highlightBorderColor = accent
            )
            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(
                    text = member.name,
                    style = MaterialTheme.typography.titleSmall,
                    color = SquadWhite,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    Icon(
                        imageVector = if (member.birthday) Icons.Rounded.Cake else Icons.Rounded.WorkHistory,
                        contentDescription = null,
                        tint = accent,
                        modifier = Modifier.size(14.dp)
                    )
                    Text(badgeText, style = MaterialTheme.typography.labelMedium, color = accent)
                }
            }
        }
    }
}

fun mapServerRoute(serverRoute: String): String {
    return when (serverRoute.trim().lowercase()) {
        "home", "life", "announcement" -> Routes.HOME
        "directory", "connect" -> Routes.DIRECTORY
        "feed" -> Routes.FEED
        "notifications" -> Routes.NOTIFICATIONS
        "profile" -> Routes.PROFILE
        "documents" -> Routes.DOCUMENTS
        "payslips" -> Routes.PAYSLIPS
        "insurance" -> Routes.INSURANCE
        "assets" -> Routes.ASSETS
        "bank", "bank_details" -> Routes.BANK_DETAILS
        "reimbursements" -> Routes.REIMBURSEMENTS
        "leave", "leave_requests" -> Routes.LEAVE_REQUESTS
        "requests", "hr_requests" -> Routes.HR_REQUESTS
        "rewards" -> Routes.REWARDS
        "speak-up" -> Routes.SPEAK_UP
        "dna" -> Routes.DNA
        "careers" -> Routes.CAREERS
        else -> Routes.HOME
    }
}
