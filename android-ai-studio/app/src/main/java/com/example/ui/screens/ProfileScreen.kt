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
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForwardIos
import androidx.compose.material.icons.rounded.AccountBalance
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.Business
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.Devices
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.EventAvailable
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.HealthAndSafety
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.LocalHospital
import androidx.compose.material.icons.rounded.PersonSearch
import androidx.compose.material.icons.rounded.Phone
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.SupportAgent
import androidx.compose.material.icons.rounded.WorkOutline
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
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
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.data.model.EmployeeProfile
import com.example.ui.components.MemberAvatar
import com.example.ui.components.ShimmerBlock
import com.example.ui.components.SquadCameraButton
import com.example.ui.components.SquadErrorState
import com.example.ui.components.StatusPill
import com.example.ui.components.floatingNavBottomPadding
import com.example.ui.navigation.Routes
import com.example.ui.state.ShreyasUiState
import com.example.ui.theme.MonoFontFamily
import com.example.ui.theme.SquadCharcoal
import com.example.ui.theme.SquadGold
import com.example.ui.theme.SquadGoldMuted
import com.example.ui.theme.SquadOutlineSubtle
import com.example.ui.theme.SquadSurface
import com.example.ui.theme.SquadSurfaceElevated
import com.example.ui.theme.SquadTextMuted
import com.example.ui.theme.SquadTextSecondary
import com.example.ui.theme.SquadWhite

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProfileScreen(
    uiState: ShreyasUiState,
    onRefresh: () -> Unit,
    onOpenNotifications: () -> Unit,
    onOpenMenu: () -> Unit,
    onUpdatePhotoClick: () -> Unit,
    onUpdateContactDetails: (String, String, String, String, () -> Unit) -> Unit,
    onOpenOwnSocialProfile: (String) -> Unit,
    onNavigateRoute: (String) -> Unit
) {
    val ws = uiState.workspace
    val employee = uiState.activeEmployee
    var showEditContactSheet by remember { mutableStateOf(false) }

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

        PullToRefreshBox(
            isRefreshing = uiState.isWorkspaceLoading && ws != null,
            onRefresh = onRefresh,
            modifier = Modifier.fillMaxSize()
        ) {
            if (uiState.isWorkspaceLoading && ws == null) {
                Column(
                    modifier = Modifier.padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    ShimmerBlock(Modifier.fillMaxWidth().height(152.dp), 22.dp)
                    ShimmerBlock(Modifier.fillMaxWidth().height(120.dp), 18.dp)
                    repeat(4) {
                        ShimmerBlock(Modifier.fillMaxWidth().height(64.dp), 16.dp)
                    }
                }
            } else if (uiState.workspaceError != null && ws == null) {
                Box(Modifier.padding(20.dp)) {
                    SquadErrorState(
                        message = uiState.workspaceError,
                        onRetry = onRefresh
                    )
                }
            } else {
                val navClearance = floatingNavBottomPadding()
                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .testTag("profile_list"),
                    contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 8.dp, bottom = navClearance),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    // Identity header card
                    item(key = "profile_identity") {
                        Surface(
                            shape = RoundedCornerShape(20.dp),
                            color = SquadSurface,
                            border = BorderStroke(1.dp, SquadOutlineSubtle),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(18.dp),
                                verticalArrangement = Arrangement.spacedBy(14.dp)
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(16.dp)
                                ) {
                                    Box {
                                        MemberAvatar(
                                            photoUrl = uiState.authenticatedEmployeePhoto,
                                            fullName = employee?.fullName ?: uiState.session?.displayName ?: "Member",
                                            size = 80.dp,
                                            highlightBorderColor = SquadGold
                                        )
                                        SquadCameraButton(
                                            isUploading = uiState.isUploadingPhoto,
                                            onClick = onUpdatePhotoClick,
                                            testTag = "profile_camera_button",
                                            modifier = Modifier.align(Alignment.BottomEnd)
                                        )
                                    }

                                    Column(
                                        modifier = Modifier.weight(1f),
                                        verticalArrangement = Arrangement.spacedBy(4.dp)
                                    ) {
                                        Text(
                                            text = employee?.fullName ?: uiState.session?.displayName.orEmpty(),
                                            style = MaterialTheme.typography.headlineSmall,
                                            color = SquadWhite,
                                            maxLines = 2,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        if (!employee?.designation.isNullOrBlank()) {
                                            Text(
                                                text = employee!!.designation,
                                                style = MaterialTheme.typography.bodyMedium,
                                                color = SquadGold,
                                                fontWeight = FontWeight.Medium
                                            )
                                        }
                                        val deptEntity = listOfNotNull(
                                            employee?.department?.takeIf { it.isNotBlank() },
                                            employee?.entity?.takeIf { it.isNotBlank() }
                                        ).joinToString(" • ")
                                        if (deptEntity.isNotBlank()) {
                                            Text(
                                                text = deptEntity,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = SquadTextSecondary
                                            )
                                        }
                                        Row(
                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            if (!employee?.squadId.isNullOrBlank()) {
                                                Text(
                                                    text = employee!!.squadId,
                                                    style = MaterialTheme.typography.labelMedium.copy(
                                                        fontFamily = MonoFontFamily
                                                    ),
                                                    color = SquadTextMuted
                                                )
                                            }
                                            if (!employee?.status.isNullOrBlank()) {
                                                StatusPill(status = employee!!.status)
                                            }
                                        }
                                    }
                                }

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    OutlinedButton(
                                        onClick = { showEditContactSheet = true },
                                        enabled = employee != null,
                                        border = BorderStroke(1.dp, SquadOutlineSubtle),
                                        colors = ButtonDefaults.outlinedButtonColors(contentColor = SquadWhite),
                                        shape = RoundedCornerShape(14.dp),
                                        modifier = Modifier
                                            .weight(1f)
                                            .height(48.dp)
                                            .testTag("profile_edit_contact_button")
                                    ) {
                                        Icon(Icons.Rounded.Edit, null, modifier = Modifier.size(16.dp))
                                        Spacer(Modifier.width(6.dp))
                                        Text("Edit Contact", maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    }
                                    OutlinedButton(
                                        onClick = {
                                            val empId = uiState.currentEmployeeId
                                            if (empId.isNotBlank()) onOpenOwnSocialProfile(empId)
                                        },
                                        border = BorderStroke(1.dp, SquadGold.copy(alpha = 0.5f)),
                                        colors = ButtonDefaults.outlinedButtonColors(contentColor = SquadGold),
                                        shape = RoundedCornerShape(14.dp),
                                        modifier = Modifier
                                            .weight(1f)
                                            .height(48.dp)
                                            .testTag("profile_social_button")
                                    ) {
                                        Icon(Icons.Rounded.PersonSearch, null, modifier = Modifier.size(16.dp))
                                        Spacer(Modifier.width(6.dp))
                                        Text("Social Profile", maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    }
                                }
                            }
                        }
                    }

                    // Employment & Contact Details card
                    if (employee != null) {
                        item(key = "profile_details") {
                            Surface(
                                shape = RoundedCornerShape(20.dp),
                                color = SquadSurface,
                                border = BorderStroke(1.dp, SquadOutlineSubtle),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(
                                    modifier = Modifier.padding(18.dp),
                                    verticalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    Text(
                                        text = "EMPLOYMENT & CONTACT",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = SquadTextMuted
                                    )
                                    if (employee.companyEmail.isNotBlank()) {
                                        ProfileInfoRow(Icons.Rounded.Email, "Work Email", employee.companyEmail)
                                    }
                                    if (employee.email.isNotBlank() && employee.email != employee.companyEmail) {
                                        ProfileInfoRow(Icons.Rounded.Email, "Personal Email", employee.email)
                                    }
                                    if (employee.phone.isNotBlank()) {
                                        ProfileInfoRow(Icons.Rounded.Phone, "Phone", employee.phone)
                                    }
                                    if (employee.employmentType.isNotBlank()) {
                                        ProfileInfoRow(Icons.Rounded.WorkOutline, "Employment Type", employee.employmentType)
                                    }
                                    if (employee.entity.isNotBlank()) {
                                        ProfileInfoRow(Icons.Rounded.Business, "Entity", employee.entity)
                                    }
                                    if (employee.joiningDate.isNotBlank()) {
                                        ProfileInfoRow(Icons.Rounded.EventAvailable, "Joining Date", employee.joiningDate)
                                    }
                                    if (employee.bloodGroup.isNotBlank()) {
                                        ProfileInfoRow(Icons.Rounded.LocalHospital, "Blood Group", employee.bloodGroup)
                                    }
                                    if (employee.currentAddress.isNotBlank()) {
                                        ProfileInfoRow(Icons.Rounded.Home, "Current Address", employee.currentAddress)
                                    }
                                    val emergency = listOf(employee.emergencyContactName, employee.emergencyPhone)
                                        .filter { it.isNotBlank() }
                                        .joinToString(" • ")
                                    if (emergency.isNotBlank()) {
                                        ProfileInfoRow(Icons.Rounded.HealthAndSafety, "Emergency Contact", emergency)
                                    }
                                }
                            }
                        }
                    }

                    // HR Workspace Hub
                    item(key = "hr_workspace_header") {
                        Text(
                            text = "MY HR WORKSPACE",
                            style = MaterialTheme.typography.labelSmall,
                            color = SquadTextMuted,
                            modifier = Modifier.padding(top = 4.dp, start = 4.dp)
                        )
                    }

                    item(key = "hr_workspace_group_records") {
                        Surface(
                            shape = RoundedCornerShape(20.dp),
                            color = SquadSurface,
                            border = BorderStroke(1.dp, SquadOutlineSubtle),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column {
                                WorkspaceHubRow(
                                    icon = Icons.Rounded.ReceiptLong,
                                    title = "Payslips",
                                    subtitle = if ((ws?.payslips?.size ?: 0) > 0) "${ws?.payslips?.size} statements available" else "Monthly salary statements & PDF",
                                    tag = "hub_payslips",
                                    onClick = { onNavigateRoute(Routes.PAYSLIPS) }
                                )
                                HorizontalDivider(color = SquadOutlineSubtle)
                                WorkspaceHubRow(
                                    icon = Icons.Rounded.HealthAndSafety,
                                    title = "Insurance & e-Card",
                                    subtitle = ws?.insurance?.provider?.ifBlank { null } ?: "Policy coverage & health card",
                                    tag = "hub_insurance",
                                    onClick = { onNavigateRoute(Routes.INSURANCE) }
                                )
                                HorizontalDivider(color = SquadOutlineSubtle)
                                WorkspaceHubRow(
                                    icon = Icons.Rounded.FolderOpen,
                                    title = "Documents",
                                    subtitle = "${ws?.documents?.size ?: 0} official HR records",
                                    tag = "hub_documents",
                                    onClick = { onNavigateRoute(Routes.DOCUMENTS) }
                                )
                                HorizontalDivider(color = SquadOutlineSubtle)
                                WorkspaceHubRow(
                                    icon = Icons.Rounded.Devices,
                                    title = "Assigned Assets",
                                    subtitle = "${ws?.assets?.size ?: 0} company devices & equipment",
                                    tag = "hub_assets",
                                    onClick = { onNavigateRoute(Routes.ASSETS) }
                                )
                            }
                        }
                    }

                    item(key = "hr_workspace_group_requests") {
                        Surface(
                            shape = RoundedCornerShape(20.dp),
                            color = SquadSurface,
                            border = BorderStroke(1.dp, SquadOutlineSubtle),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column {
                                WorkspaceHubRow(
                                    icon = Icons.Rounded.AccountBalance,
                                    title = "Bank Details Update",
                                    subtitle = if (ws?.hasPendingBankUpdate == true) {
                                        "1 pending Accounts review"
                                    } else {
                                        "${ws?.bankUpdateRequests?.size ?: 0} update requests"
                                    },
                                    tag = "hub_bank",
                                    onClick = { onNavigateRoute(Routes.BANK_DETAILS) }
                                )
                                HorizontalDivider(color = SquadOutlineSubtle)
                                WorkspaceHubRow(
                                    icon = Icons.Rounded.EventAvailable,
                                    title = "Leave Requests",
                                    subtitle = "${ws?.leaveRequests?.size ?: 0} leave applications",
                                    tag = "hub_leave",
                                    onClick = { onNavigateRoute(Routes.LEAVE_REQUESTS) }
                                )
                                HorizontalDivider(color = SquadOutlineSubtle)
                                WorkspaceHubRow(
                                    icon = Icons.Rounded.SupportAgent,
                                    title = "General HR Requests",
                                    subtitle = "${ws?.generalRequests?.size ?: 0} HR / Manager / Accounts tickets",
                                    tag = "hub_hr_requests",
                                    onClick = { onNavigateRoute(Routes.HR_REQUESTS) }
                                )
                                HorizontalDivider(color = SquadOutlineSubtle)
                                WorkspaceHubRow(
                                    icon = Icons.Rounded.Badge,
                                    title = "Reimbursements",
                                    subtitle = "${ws?.reimbursements?.size ?: 0} expense claims & receipts",
                                    tag = "hub_reimbursements",
                                    onClick = { onNavigateRoute(Routes.REIMBURSEMENTS) }
                                )
                            }
                        }
                    }

                    item(key = "profile_bottom_spacer") {
                        Spacer(Modifier.height(24.dp))
                    }
                }
            }
        }
    }

    if (showEditContactSheet && employee != null) {
        EditContactDetailsSheet(
            employee = employee,
            isSubmitting = uiState.isSubmittingAction,
            onDismiss = { showEditContactSheet = false },
            onSave = { phone, address, emName, emPhone ->
                onUpdateContactDetails(phone, address, emName, emPhone) {
                    showEditContactSheet = false
                }
            }
        )
    }
}

@Composable
private fun ProfileInfoRow(
    icon: ImageVector,
    label: String,
    value: String
) {
    Row(
        verticalAlignment = Alignment.Top,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = SquadGold,
            modifier = Modifier
                .padding(top = 2.dp)
                .size(18.dp)
        )
        Column(modifier = Modifier.weight(1f)) {
            Text(label, style = MaterialTheme.typography.labelSmall, color = SquadTextMuted)
            Text(value, style = MaterialTheme.typography.bodyMedium, color = SquadWhite)
        }
    }
}

@Composable
private fun WorkspaceHubRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    tag: String,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 14.dp)
            .testTag(tag),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Surface(
            shape = RoundedCornerShape(12.dp),
            color = SquadGoldMuted,
            modifier = Modifier.size(40.dp)
        ) {
            Box(contentAlignment = Alignment.Center) {
                Icon(icon, null, tint = SquadGold, modifier = Modifier.size(20.dp))
            }
        }
        Column(modifier = Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleSmall, color = SquadWhite)
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = SquadTextSecondary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        Icon(
            imageVector = Icons.AutoMirrored.Rounded.ArrowForwardIos,
            contentDescription = null,
            tint = SquadTextMuted,
            modifier = Modifier.size(14.dp)
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun EditContactDetailsSheet(
    employee: EmployeeProfile,
    isSubmitting: Boolean,
    onDismiss: () -> Unit,
    onSave: (String, String, String, String) -> Unit
) {
    var phone by remember(employee.phone) { mutableStateOf(employee.phone) }
    var currentAddress by remember(employee.currentAddress) { mutableStateOf(employee.currentAddress) }
    var emergencyName by remember(employee.emergencyContactName) { mutableStateOf(employee.emergencyContactName) }
    var emergencyPhone by remember(employee.emergencyPhone) { mutableStateOf(employee.emergencyPhone) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = SquadSurface,
        contentColor = SquadWhite
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp)
                .navigationBarsPadding(),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text("Edit Contact Details", style = MaterialTheme.typography.headlineSmall, color = SquadWhite)
            Text(
                text = "Only your phone, current address, and emergency contact can be edited directly. Other HR fields are managed by HR.",
                style = MaterialTheme.typography.bodySmall,
                color = SquadTextSecondary
            )

            OutlinedTextField(
                value = phone,
                onValueChange = { if (it.length <= 200) phone = it },
                label = { Text("Phone Number") },
                singleLine = true,
                colors = squadTextFieldColors(),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().testTag("edit_contact_phone")
            )
            OutlinedTextField(
                value = currentAddress,
                onValueChange = { if (it.length <= 2000) currentAddress = it },
                label = { Text("Current Address") },
                minLines = 2,
                maxLines = 4,
                colors = squadTextFieldColors(),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().testTag("edit_contact_address")
            )
            OutlinedTextField(
                value = emergencyName,
                onValueChange = { if (it.length <= 200) emergencyName = it },
                label = { Text("Emergency Contact Name") },
                singleLine = true,
                colors = squadTextFieldColors(),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().testTag("edit_contact_emergency_name")
            )
            OutlinedTextField(
                value = emergencyPhone,
                onValueChange = { if (it.length <= 200) emergencyPhone = it },
                label = { Text("Emergency Contact Phone") },
                singleLine = true,
                colors = squadTextFieldColors(),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().testTag("edit_contact_emergency_phone")
            )

            Spacer(Modifier.height(4.dp))
            Button(
                onClick = { onSave(phone, currentAddress, emergencyName, emergencyPhone) },
                enabled = !isSubmitting,
                colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp)
                    .testTag("save_contact_button")
            ) {
                if (isSubmitting) {
                    CircularProgressIndicator(color = SquadCharcoal, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                } else {
                    Text("Save Changes", fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}
