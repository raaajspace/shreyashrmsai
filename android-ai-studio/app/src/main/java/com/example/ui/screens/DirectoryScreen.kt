package com.example.ui.screens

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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Sort
import androidx.compose.material.icons.automirrored.rounded.ViewList
import androidx.compose.material.icons.rounded.Cake
import androidx.compose.material.icons.rounded.ChatBubbleOutline
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.GridView
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.PersonRemove
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.WorkHistory
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.example.R
import com.example.data.model.DirectoryMember
import com.example.ui.components.MemberAvatar
import com.example.ui.components.ShimmerBlock
import com.example.ui.components.SquadEmptyState
import com.example.ui.components.SquadErrorState
import com.example.ui.components.SquadHeaderBar
import com.example.ui.components.floatingNavBottomPadding
import com.example.ui.state.ShreyasUiState
import com.example.ui.theme.DisplayFontFamily
import com.example.ui.theme.SquadCelebration
import com.example.ui.theme.SquadCharcoal
import com.example.ui.theme.SquadGold
import com.example.ui.theme.SquadGoldMuted
import com.example.ui.theme.SquadOutlineSubtle
import com.example.ui.theme.SquadSuccess
import com.example.ui.theme.SquadSurface
import com.example.ui.theme.SquadSurfaceElevated
import com.example.ui.theme.SquadTextMuted
import com.example.ui.theme.SquadTextSecondary
import com.example.ui.theme.SquadWhite
import com.example.util.DataUriHelper

private enum class DirectorySort(val label: String) {
    NAME_ASC("Name (A–Z)"),
    NAME_DESC("Name (Z–A)"),
    RECENT_JOIN("Recent Join"),
    CELEBRATIONS("Celebrations First")
}

private enum class CelebrationFilter(val label: String) {
    ALL("All"),
    BIRTHDAYS("Birthdays"),
    ANNIVERSARIES("Anniversaries")
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DirectoryScreen(
    uiState: ShreyasUiState,
    onRefresh: () -> Unit,
    onOpenNotifications: () -> Unit,
    onOpenMenu: () -> Unit,
    onOpenMemberProfile: (String) -> Unit,
    onToggleFollow: (String) -> Unit,
    onWhatsAppClick: (String) -> Unit,
    onEmailClick: (String) -> Unit
) {
    val people = uiState.squad.people
    var searchQuery by rememberSaveable { mutableStateOf("") }
    var isGridView by rememberSaveable { mutableStateOf(true) }
    var selectedCompany by rememberSaveable { mutableStateOf("All") }
    var selectedDepartment by rememberSaveable { mutableStateOf("All") }
    var selectedDesignation by rememberSaveable { mutableStateOf("All") }
    var celebrationFilter by rememberSaveable { mutableStateOf(CelebrationFilter.ALL) }
    var sortOption by rememberSaveable { mutableStateOf(DirectorySort.NAME_ASC) }
    var showSortMenu by remember { mutableStateOf(false) }

    val companies by remember(people) {
        derivedStateOf { listOf("All") + people.map { it.company }.filter { it.isNotBlank() }.distinct().sorted() }
    }
    val departments by remember(people) {
        derivedStateOf { listOf("All") + people.map { it.department }.filter { it.isNotBlank() }.distinct().sorted() }
    }
    val designations by remember(people) {
        derivedStateOf { listOf("All") + people.map { it.designation }.filter { it.isNotBlank() }.distinct().sorted() }
    }

    val filteredMembers by remember(
        people, searchQuery, selectedCompany, selectedDepartment, selectedDesignation, celebrationFilter, sortOption
    ) {
        derivedStateOf {
            val q = searchQuery.trim().lowercase()
            val list = people.filter { m ->
                val matchesQ = q.isEmpty() ||
                    m.name.lowercase().contains(q) ||
                    m.designation.lowercase().contains(q) ||
                    m.department.lowercase().contains(q) ||
                    m.company.lowercase().contains(q) ||
                    m.email.lowercase().contains(q)
                val matchesCo = selectedCompany == "All" || m.company.equals(selectedCompany, true)
                val matchesDept = selectedDepartment == "All" || m.department.equals(selectedDepartment, true)
                val matchesDesig = selectedDesignation == "All" || m.designation.equals(selectedDesignation, true)
                val matchesCel = when (celebrationFilter) {
                    CelebrationFilter.ALL -> true
                    CelebrationFilter.BIRTHDAYS -> m.birthday
                    CelebrationFilter.ANNIVERSARIES -> m.anniversary
                }
                matchesQ && matchesCo && matchesDept && matchesDesig && matchesCel
            }
            when (sortOption) {
                DirectorySort.NAME_ASC -> list.sortedBy { it.name.lowercase() }
                DirectorySort.NAME_DESC -> list.sortedByDescending { it.name.lowercase() }
                DirectorySort.RECENT_JOIN -> list.sortedByDescending { it.joined }
                DirectorySort.CELEBRATIONS -> list.sortedWith(
                    compareByDescending<DirectoryMember> { it.birthday || it.anniversary }
                        .thenBy { it.name.lowercase() }
                )
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(SquadCharcoal)
            .statusBarsPadding()
    ) {
        SquadTopBar(
            unreadCount = uiState.unreadNotificationsCount,
            onOpenNotifications = onOpenNotifications,
            onOpenMenu = onOpenMenu
        )

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text("Squad Directory", style = MaterialTheme.typography.headlineLarge, color = SquadWhite)
                Text("${filteredMembers.size} active members", style = MaterialTheme.typography.bodySmall, color = SquadTextMuted)
            }

            Row(verticalAlignment = Alignment.CenterVertically) {
                Box {
                    IconButton(
                        onClick = { showSortMenu = true },
                        modifier = Modifier.testTag("directory_sort_button")
                    ) {
                        Icon(Icons.AutoMirrored.Rounded.Sort, stringResource(R.string.cd_sort), tint = SquadWhite)
                    }
                    DropdownMenu(
                        expanded = showSortMenu,
                        onDismissRequest = { showSortMenu = false },
                        containerColor = SquadSurfaceElevated
                    ) {
                        DirectorySort.entries.forEach { option ->
                            DropdownMenuItem(
                                text = {
                                    Text(
                                        text = option.label,
                                        color = if (sortOption == option) SquadGold else SquadWhite,
                                        fontWeight = if (sortOption == option) FontWeight.Bold else FontWeight.Normal
                                    )
                                },
                                onClick = {
                                    sortOption = option
                                    showSortMenu = false
                                }
                            )
                        }
                    }
                }

                IconButton(
                    onClick = { isGridView = !isGridView },
                    modifier = Modifier.testTag("directory_view_toggle")
                ) {
                    Icon(
                        imageVector = if (isGridView) Icons.AutoMirrored.Rounded.ViewList else Icons.Rounded.GridView,
                        contentDescription = stringResource(R.string.cd_toggle_view),
                        tint = SquadGold
                    )
                }
            }
        }

        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            placeholder = { Text("Search name, role, team, or company…", color = SquadTextMuted) },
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
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 8.dp)
                .testTag("directory_search_input")
        )

        // Filter Chips: Celebrations, Companies (if > 1), Departments
        LazyRow(
            contentPadding = PaddingValues(horizontal = 20.dp, vertical = 4.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            items(CelebrationFilter.entries, key = { "cf_${it.name}" }) { cf ->
                val selected = celebrationFilter == cf
                FilterChip(
                    selected = selected,
                    onClick = { celebrationFilter = cf },
                    label = { Text(cf.label) },
                    leadingIcon = when (cf) {
                        CelebrationFilter.BIRTHDAYS -> ({ Icon(Icons.Rounded.Cake, null, modifier = Modifier.size(16.dp)) })
                        CelebrationFilter.ANNIVERSARIES -> ({ Icon(Icons.Rounded.WorkHistory, null, modifier = Modifier.size(16.dp)) })
                        CelebrationFilter.ALL -> null
                    },
                    colors = FilterChipDefaults.filterChipColors(
                        containerColor = SquadSurface,
                        labelColor = SquadTextSecondary,
                        selectedContainerColor = SquadGold,
                        selectedLabelColor = SquadCharcoal,
                        selectedLeadingIconColor = SquadCharcoal
                    )
                )
            }

            if (companies.size > 2) {
                items(companies.drop(1), key = { "co_$it" }) { company ->
                    val selected = selectedCompany == company
                    FilterChip(
                        selected = selected,
                        onClick = { selectedCompany = if (selected) "All" else company },
                        label = { Text(company) },
                        colors = FilterChipDefaults.filterChipColors(
                            containerColor = SquadSurface,
                            labelColor = SquadTextSecondary,
                            selectedContainerColor = SquadGoldMuted,
                            selectedLabelColor = SquadGold
                        )
                    )
                }
            }

            if (departments.size > 1) {
                items(departments.drop(1), key = { "dept_$it" }) { dept ->
                    val selected = selectedDepartment == dept
                    FilterChip(
                        selected = selected,
                        onClick = { selectedDepartment = if (selected) "All" else dept },
                        label = { Text(dept) },
                        colors = FilterChipDefaults.filterChipColors(
                            containerColor = SquadSurface,
                            labelColor = SquadTextSecondary,
                            selectedContainerColor = SquadGoldMuted,
                            selectedLabelColor = SquadGold
                        )
                    )
                }
            }
            if (designations.size > 1) {
                items(designations.drop(1), key = { "desig_$it" }) { desig ->
                    val selected = selectedDesignation == desig
                    FilterChip(
                        selected = selected,
                        onClick = { selectedDesignation = if (selected) "All" else desig },
                        label = { Text(desig) },
                        colors = FilterChipDefaults.filterChipColors(
                            containerColor = SquadSurface,
                            labelColor = SquadTextSecondary,
                            selectedContainerColor = SquadGoldMuted,
                            selectedLabelColor = SquadGold
                        )
                    )
                }
            }
        }

        Spacer(Modifier.height(6.dp))

        PullToRefreshBox(
            isRefreshing = uiState.isSquadLoading && people.isNotEmpty(),
            onRefresh = onRefresh,
            modifier = Modifier.fillMaxSize()
        ) {
            val hasFilters = searchQuery.isNotBlank() || selectedDepartment != "All" ||
                selectedCompany != "All" || selectedDesignation != "All" || celebrationFilter != CelebrationFilter.ALL
            when {
                uiState.isSquadLoading && people.isEmpty() -> DirectorySkeletonGrid()
                !uiState.squadError.isNullOrBlank() && people.isEmpty() -> {
                    Box(Modifier.padding(20.dp)) {
                        SquadErrorState(message = uiState.squadError, onRetry = onRefresh)
                    }
                }
                filteredMembers.isEmpty() -> {
                    Box(Modifier.padding(20.dp)) {
                        SquadEmptyState(
                            icon = Icons.Rounded.Groups,
                            title = if (people.isEmpty()) "No directory members available" else "No matching squad members",
                            subtitle = if (people.isEmpty()) "Pull down to refresh from hrms.shreyasops.com."
                            else "Try adjusting your search or filter selections.",
                            actionLabel = if (hasFilters) "Clear Filters" else "Refresh",
                            onAction = {
                                if (hasFilters) {
                                    searchQuery = ""
                                    selectedCompany = "All"
                                    selectedDepartment = "All"
                                    selectedDesignation = "All"
                                    celebrationFilter = CelebrationFilter.ALL
                                } else {
                                    onRefresh()
                                }
                            }
                        )
                    }
                }
                isGridView -> {
                    val navClearance = floatingNavBottomPadding()
                    LazyVerticalGrid(
                        columns = GridCells.Adaptive(minSize = 164.dp),
                        contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 10.dp, bottom = navClearance),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp),
                        modifier = Modifier.fillMaxSize().testTag("directory_grid")
                    ) {
                        items(filteredMembers, key = { it.id }) { member ->
                            DirectoryPortraitCard(
                                member = member,
                                isSelf = member.id == uiState.currentEmployeeId,
                                isFollowing = member.id in uiState.squad.following,
                                onClick = { onOpenMemberProfile(member.id) },
                                onToggleFollow = { onToggleFollow(member.id) },
                                onWhatsAppClick = { onWhatsAppClick(member.whatsapp) },
                                onEmailClick = { onEmailClick(member.email) }
                            )
                        }
                        item(span = { GridItemSpan(maxLineSpan) }) { Spacer(Modifier.height(8.dp)) }
                    }
                }
                else -> {
                    val navClearance = floatingNavBottomPadding()
                    LazyColumn(
                        contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 10.dp, bottom = navClearance),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                        modifier = Modifier.fillMaxSize().testTag("directory_list")
                    ) {
                        items(filteredMembers, key = { it.id }) { member ->
                            DirectoryListCard(
                                member = member,
                                isSelf = member.id == uiState.currentEmployeeId,
                                isFollowing = member.id in uiState.squad.following,
                                onClick = { onOpenMemberProfile(member.id) },
                                onToggleFollow = { onToggleFollow(member.id) },
                                onWhatsAppClick = { onWhatsAppClick(member.whatsapp) },
                                onEmailClick = { onEmailClick(member.email) }
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DirectoryPortraitCard(
    member: DirectoryMember,
    isSelf: Boolean,
    isFollowing: Boolean,
    onClick: () -> Unit,
    onToggleFollow: () -> Unit,
    onWhatsAppClick: () -> Unit,
    onEmailClick: () -> Unit
) {
    val photoModel = remember(member.photo) { DataUriHelper.toCoilImageModel(member.photo) }
    val milestoneTag = when {
        member.birthday && member.anniversary -> "🎂 ★ Today"
        member.birthday -> "🎂 Birthday"
        member.anniversary -> "★ Anniversary"
        else -> null
    }

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .testTag("directory_member_${member.id}")
            .clip(RoundedCornerShape(20.dp))
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(20.dp),
        color = SquadSurface,
        border = BorderStroke(
            1.dp,
            if (member.birthday || member.anniversary) SquadGold.copy(alpha = 0.5f) else SquadOutlineSubtle
        )
    ) {
        Column {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(0.86f)
                    .background(SquadSurfaceElevated)
            ) {
                val initials = member.name.split(" ").filter { it.isNotBlank() }.take(2)
                    .joinToString("") { it.first().uppercase() }.ifBlank { "SS" }
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text(
                        text = initials,
                        style = MaterialTheme.typography.displaySmall.copy(fontFamily = DisplayFontFamily),
                        color = SquadGold.copy(alpha = 0.5f)
                    )
                }

                if (photoModel != null) {
                    AsyncImage(
                        model = photoModel,
                        contentDescription = member.name,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(92.dp)
                        .align(Alignment.BottomCenter)
                        .background(
                            Brush.verticalGradient(listOf(Color.Transparent, SquadSurface.copy(alpha = 0.96f)))
                        )
                )

                if (milestoneTag != null) {
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = SquadCharcoal.copy(alpha = 0.84f),
                        border = BorderStroke(1.dp, SquadGold.copy(alpha = 0.6f)),
                        modifier = Modifier.align(Alignment.TopStart).padding(10.dp)
                    ) {
                        Text(
                            text = milestoneTag,
                            style = MaterialTheme.typography.labelSmall,
                            color = SquadGold,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                        )
                    }
                }

                if (!isSelf) {
                    Surface(
                        shape = CircleShape,
                        color = if (isFollowing) SquadGold else SquadCharcoal.copy(alpha = 0.78f),
                        border = BorderStroke(1.dp, if (isFollowing) SquadGold else SquadOutlineSubtle),
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .padding(8.dp)
                    ) {
                        IconButton(onClick = onToggleFollow) {
                            Icon(
                                imageVector = if (isFollowing) Icons.Rounded.PersonRemove else Icons.Rounded.PersonAdd,
                                contentDescription = if (isFollowing) "Unfollow ${member.name}" else "Follow ${member.name}",
                                tint = if (isFollowing) SquadCharcoal else SquadGold,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                }

                Column(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(horizontal = 12.dp, vertical = 8.dp)
                ) {
                    Text(member.name, style = MaterialTheme.typography.titleMedium, color = SquadWhite, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    if (member.designation.isNotBlank()) {
                        Text(member.designation, style = MaterialTheme.typography.bodySmall, color = SquadTextSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = 12.dp, end = 4.dp, top = 4.dp, bottom = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = member.department.ifBlank { member.company.ifBlank { "Squad" } },
                    style = MaterialTheme.typography.labelSmall,
                    color = SquadGold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )

                // Strictly only show WhatsApp/Email when configured on server (never fallback to private phone)
                Row {
                    if (member.whatsapp.isNotBlank()) {
                        IconButton(onClick = onWhatsAppClick) {
                            Icon(Icons.Rounded.ChatBubbleOutline, stringResource(R.string.cd_whatsapp), tint = SquadSuccess, modifier = Modifier.size(18.dp))
                        }
                    }
                    if (member.email.isNotBlank()) {
                        IconButton(onClick = onEmailClick) {
                            Icon(Icons.Rounded.Email, stringResource(R.string.cd_email), tint = SquadWhite, modifier = Modifier.size(18.dp))
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DirectoryListCard(
    member: DirectoryMember,
    isSelf: Boolean,
    isFollowing: Boolean,
    onClick: () -> Unit,
    onToggleFollow: () -> Unit,
    onWhatsAppClick: () -> Unit,
    onEmailClick: () -> Unit
) {
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .testTag("directory_member_${member.id}")
            .clip(RoundedCornerShape(20.dp))
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(20.dp),
        color = SquadSurface,
        border = BorderStroke(1.dp, SquadOutlineSubtle)
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            MemberAvatar(
                photoUrl = member.photo,
                fullName = member.name,
                size = 60.dp,
                highlightBorderColor = when {
                    member.birthday -> SquadGold
                    member.anniversary -> SquadCelebration
                    else -> null
                }
            )
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(member.name, style = MaterialTheme.typography.titleMedium, color = SquadWhite, maxLines = 1, overflow = TextOverflow.Ellipsis)
                if (member.designation.isNotBlank()) {
                    Text(member.designation, style = MaterialTheme.typography.bodySmall, color = SquadTextSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (member.department.isNotBlank()) {
                        Text(member.department.uppercase(), style = MaterialTheme.typography.labelSmall, color = SquadGold)
                    }
                    if (member.birthday) {
                        Text("• Birthday", style = MaterialTheme.typography.labelSmall, color = SquadGold)
                    } else if (member.anniversary) {
                        Text("• Anniversary", style = MaterialTheme.typography.labelSmall, color = SquadCelebration)
                    }
                }
            }
            Row {
                if (!isSelf) {
                    IconButton(onClick = onToggleFollow) {
                        Icon(
                            imageVector = if (isFollowing) Icons.Rounded.PersonRemove else Icons.Rounded.PersonAdd,
                            contentDescription = if (isFollowing) "Unfollow" else "Follow",
                            tint = if (isFollowing) SquadGold else SquadTextSecondary,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
                if (member.whatsapp.isNotBlank()) {
                    IconButton(onClick = onWhatsAppClick) {
                        Icon(Icons.Rounded.ChatBubbleOutline, stringResource(R.string.cd_whatsapp), tint = SquadSuccess, modifier = Modifier.size(20.dp))
                    }
                }
                if (member.email.isNotBlank()) {
                    IconButton(onClick = onEmailClick) {
                        Icon(Icons.Rounded.Email, stringResource(R.string.cd_email), tint = SquadWhite, modifier = Modifier.size(20.dp))
                    }
                }
            }
        }
    }
}

@Composable
private fun DirectorySkeletonGrid() {
    LazyVerticalGrid(
        columns = GridCells.Fixed(2),
        contentPadding = PaddingValues(20.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        items(6) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                ShimmerBlock(modifier = Modifier.fillMaxWidth().aspectRatio(0.86f), cornerRadius = 20.dp)
                ShimmerBlock(modifier = Modifier.fillMaxWidth(0.75f).height(14.dp), cornerRadius = 6.dp)
            }
        }
    }
}

@Composable
fun SquadTopBar(
    unreadCount: Int,
    onOpenNotifications: () -> Unit,
    onOpenMenu: () -> Unit
) {
    SquadHeaderBar(
        unreadCount = unreadCount,
        onOpenNotifications = onOpenNotifications,
        onOpenMenu = onOpenMenu,
        overlayOnPhoto = false
    )
}
