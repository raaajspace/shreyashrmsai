package com.example.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.ChatBubbleOutline
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.PersonRemove
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.example.R
import com.example.ui.components.MemberAvatar
import com.example.ui.components.SquadEmptyState
import com.example.ui.state.ShreyasUiState
import com.example.ui.theme.MonoFontFamily
import com.example.ui.theme.SquadCharcoal
import com.example.ui.theme.SquadGold
import com.example.ui.theme.SquadOutline
import com.example.ui.theme.SquadOutlineSubtle
import com.example.ui.theme.SquadSuccess
import com.example.ui.theme.SquadSurface
import com.example.ui.theme.SquadTextMuted
import com.example.ui.theme.SquadTextSecondary
import com.example.ui.theme.SquadWhite
import com.example.util.DataUriHelper

@Composable
fun SocialProfileScreen(
    employeeId: String,
    uiState: ShreyasUiState,
    onBack: () -> Unit,
    onToggleFollow: (String) -> Unit,
    onUpdateSocialProfile: (String?, Uri?, Boolean, () -> Unit) -> Unit,
    onWhatsApp: (String) -> Unit,
    onEmail: (String) -> Unit,
    onToggleLike: (String) -> Unit,
    onReact: (String, String) -> Unit,
    onVotePoll: (String, String) -> Unit,
    onToggleSave: (String) -> Unit,
    onReportPost: (String) -> Unit,
    onDeleteOwnPost: (String) -> Unit
) {
    val member = uiState.peopleById[employeeId]
    val isOwnProfile = employeeId == uiState.currentEmployeeId
    val isFollowing = employeeId in uiState.squad.following
    val memberPosts = remember(uiState.squad.posts, employeeId) {
        uiState.squad.posts.filter { it.authorId == employeeId && !it.isStoryItem }
    }
    var showEditSocialSheet by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(SquadCharcoal)
    ) {
        if (member == null) {
            Column(modifier = Modifier.fillMaxSize().statusBarsPadding().padding(20.dp)) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, stringResource(R.string.cd_back), tint = SquadWhite)
                }
                Spacer(Modifier.height(16.dp))
                SquadEmptyState(
                    icon = Icons.Rounded.PersonAdd,
                    title = "Member profile unavailable",
                    subtitle = "This employee record is not currently in your active directory."
                )
            }
        } else {
            val coverModel = remember(member.social.cover, member.photo) {
                DataUriHelper.toCoilImageModel(member.social.cover)
                    ?: DataUriHelper.toCoilImageModel(member.photo)
            }

            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .navigationBarsPadding(),
                contentPadding = PaddingValues(bottom = 32.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                item(key = "social_hero") {
                    Box(modifier = Modifier.fillMaxWidth().height(320.dp)) {
                        if (coverModel != null) {
                            AsyncImage(
                                model = coverModel,
                                contentDescription = member.name,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize()
                            )
                        } else {
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(
                                        Brush.radialGradient(
                                            colors = listOf(
                                                SquadGold.copy(alpha = 0.2f),
                                                SquadSurface,
                                                SquadCharcoal
                                            )
                                        )
                                    )
                            )
                        }
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(
                                    Brush.verticalGradient(
                                        0.0f to SquadCharcoal.copy(alpha = 0.6f),
                                        0.42f to Color.Transparent,
                                        1.0f to SquadCharcoal
                                    )
                                )
                        )

                        Surface(
                            shape = CircleShape,
                            color = SquadCharcoal.copy(alpha = 0.65f),
                            modifier = Modifier.statusBarsPadding().padding(16.dp).align(Alignment.TopStart)
                        ) {
                            IconButton(onClick = onBack, modifier = Modifier.testTag("social_profile_back")) {
                                Icon(Icons.AutoMirrored.Rounded.ArrowBack, stringResource(R.string.cd_back), tint = SquadWhite)
                            }
                        }

                        Row(
                            modifier = Modifier
                                .align(Alignment.BottomStart)
                                .padding(horizontal = 24.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.Bottom,
                            horizontalArrangement = Arrangement.spacedBy(16.dp)
                        ) {
                            MemberAvatar(
                                photoUrl = member.photo,
                                fullName = member.name,
                                size = 76.dp,
                                highlightBorderColor = SquadGold
                            )
                            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                if (member.department.isNotBlank()) {
                                    Text(member.department.uppercase(), style = MaterialTheme.typography.labelSmall, color = SquadGold)
                                }
                                Text(member.name, style = MaterialTheme.typography.headlineMedium, color = SquadWhite)
                                if (member.designation.isNotBlank()) {
                                    Text(member.designation, style = MaterialTheme.typography.bodyMedium, color = SquadTextSecondary)
                                }
                                if (member.company.isNotBlank()) {
                                    Text(member.company, style = MaterialTheme.typography.bodySmall, color = SquadTextMuted)
                                }
                            }
                        }
                    }
                }

                item(key = "social_stats_actions") {
                    Column(
                        modifier = Modifier.padding(horizontal = 20.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        if (member.social.bio.isNotBlank()) {
                            Text(member.social.bio, style = MaterialTheme.typography.bodyLarge, color = SquadTextSecondary)
                        }

                        Surface(
                            shape = RoundedCornerShape(20.dp),
                            color = SquadSurface,
                            border = BorderStroke(1.dp, SquadOutlineSubtle)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(vertical = 14.dp),
                                horizontalArrangement = Arrangement.SpaceEvenly
                            ) {
                                StatColumn("POSTS", memberPosts.size)
                                StatColumn("FOLLOWERS", member.social.followers)
                                StatColumn("FOLLOWING", member.social.following)
                            }
                        }

                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            if (isOwnProfile) {
                                Button(
                                    onClick = { showEditSocialSheet = true },
                                    colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal),
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier.weight(1f).height(48.dp).testTag("social_edit_button")
                                ) {
                                    Icon(Icons.Rounded.Edit, null, modifier = Modifier.size(18.dp))
                                    Spacer(Modifier.width(8.dp))
                                    Text("Edit Bio & Cover", fontWeight = FontWeight.Bold)
                                }
                            } else {
                                if (isFollowing) {
                                    OutlinedButton(
                                        onClick = { onToggleFollow(member.id) },
                                        border = BorderStroke(1.dp, SquadGold),
                                        colors = ButtonDefaults.outlinedButtonColors(contentColor = SquadGold),
                                        shape = RoundedCornerShape(14.dp),
                                        modifier = Modifier.weight(1f).height(48.dp).testTag("social_follow_button")
                                    ) {
                                        Icon(Icons.Rounded.PersonRemove, null, modifier = Modifier.size(18.dp))
                                        Spacer(Modifier.width(8.dp))
                                        Text("Following")
                                    }
                                } else {
                                    Button(
                                        onClick = { onToggleFollow(member.id) },
                                        colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal),
                                        shape = RoundedCornerShape(14.dp),
                                        modifier = Modifier.weight(1f).height(48.dp).testTag("social_follow_button")
                                    ) {
                                        Icon(Icons.Rounded.PersonAdd, null, modifier = Modifier.size(18.dp))
                                        Spacer(Modifier.width(8.dp))
                                        Text("Follow", fontWeight = FontWeight.Bold)
                                    }
                                }
                            }

                            if (member.whatsapp.isNotBlank()) {
                                OutlinedButton(
                                    onClick = { onWhatsApp(member.whatsapp) },
                                    border = BorderStroke(1.dp, SquadOutline),
                                    colors = ButtonDefaults.outlinedButtonColors(contentColor = SquadSuccess),
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier.height(48.dp)
                                ) {
                                    Icon(Icons.Rounded.ChatBubbleOutline, stringResource(R.string.cd_whatsapp), modifier = Modifier.size(18.dp))
                                }
                            }

                            if (member.email.isNotBlank()) {
                                OutlinedButton(
                                    onClick = { onEmail(member.email) },
                                    border = BorderStroke(1.dp, SquadOutline),
                                    colors = ButtonDefaults.outlinedButtonColors(contentColor = SquadWhite),
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier.height(48.dp)
                                ) {
                                    Icon(Icons.Rounded.Email, stringResource(R.string.cd_email), modifier = Modifier.size(18.dp))
                                }
                            }
                        }
                    }
                }

                item(key = "social_posts_heading") {
                    Text(
                        text = "POSTS",
                        style = MaterialTheme.typography.labelSmall,
                        color = SquadTextMuted,
                        modifier = Modifier.padding(horizontal = 20.dp, vertical = 4.dp)
                    )
                }

                if (memberPosts.isEmpty()) {
                    item(key = "social_posts_empty") {
                        Box(Modifier.padding(horizontal = 20.dp)) {
                            SquadEmptyState(
                                icon = Icons.Rounded.PersonAdd,
                                title = "No posts yet",
                                subtitle = "${member.firstName} hasn't shared any posts on Squad Feed yet."
                            )
                        }
                    }
                } else {
                    items(memberPosts, key = { "sp_${it.id}" }) { post ->
                        Box(Modifier.padding(horizontal = 20.dp)) {
                            SquadPostCard(
                                post = post,
                                peopleById = uiState.peopleById,
                                currentEmployeeId = uiState.currentEmployeeId,
                                postingEnabled = uiState.squad.settings.posting && uiState.isAdminUser,
                                onAuthorClick = {},
                                onLike = { onToggleLike(post.id) },
                                onReact = { emoji -> onReact(post.id, emoji) },
                                onCommentClick = {},
                                onVotePoll = { opt -> onVotePoll(post.id, opt) },
                                onRepostClick = {},
                                onSave = { onToggleSave(post.id) },
                                onReportClick = { onReportPost(post.id) },
                                onEditClick = {},
                                onDeleteClick = { onDeleteOwnPost(post.id) }
                            )
                        }
                    }
                }
            }

            if (showEditSocialSheet) {
                EditSocialProfileSheet(
                    initialBio = member.social.bio,
                    isSubmitting = uiState.isSubmittingAction,
                    onDismiss = { showEditSocialSheet = false },
                    onSave = { newBio, coverUri, clearCover ->
                        onUpdateSocialProfile(newBio, coverUri, clearCover) {
                            showEditSocialSheet = false
                        }
                    }
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun EditSocialProfileSheet(
    initialBio: String,
    isSubmitting: Boolean,
    onDismiss: () -> Unit,
    onSave: (String, Uri?, Boolean) -> Unit
) {
    var bio by remember { mutableStateOf(initialBio) }
    var coverUri by remember { mutableStateOf<Uri?>(null) }
    var clearCover by remember { mutableStateOf(false) }

    val coverPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            coverUri = uri
            clearCover = false
        }
    }

    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = SquadSurface, contentColor = SquadWhite) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text("Edit Social Profile", style = MaterialTheme.typography.headlineSmall, color = SquadWhite)
            OutlinedTextField(
                value = bio,
                onValueChange = { bio = it.take(300) },
                label = { Text("Bio (max 300 chars)") },
                minLines = 3,
                colors = squadTextFieldColors(),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedButton(
                    onClick = {
                        coverPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                    },
                    border = BorderStroke(1.dp, if (coverUri != null) SquadGold else SquadOutline),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = if (coverUri != null) SquadGold else SquadWhite),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1f).height(48.dp)
                ) {
                    Icon(Icons.Rounded.Image, null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(if (coverUri != null) "Cover Selected" else "Pick Cover")
                }
                OutlinedButton(
                    onClick = {
                        coverUri = null
                        clearCover = true
                    },
                    border = BorderStroke(1.dp, SquadOutline),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = SquadTextSecondary),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.height(48.dp)
                ) {
                    Text("Clear Cover")
                }
            }
            Button(
                onClick = { onSave(bio, coverUri, clearCover) },
                enabled = !isSubmitting,
                colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().height(52.dp)
            ) {
                if (isSubmitting) CircularProgressIndicator(Modifier.size(20.dp), color = SquadCharcoal, strokeWidth = 2.dp)
                else Text("Save Social Profile", fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun StatColumn(label: String, count: Int) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(count.toString(), style = MaterialTheme.typography.headlineSmall.copy(fontFamily = MonoFontFamily), color = SquadGold)
        Text(label, style = MaterialTheme.typography.labelSmall, color = SquadTextMuted)
    }
}
