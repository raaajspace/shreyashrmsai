package com.example.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountBalance
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AttachFile
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.EventAvailable
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.SupportAgent
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.data.model.EmployeeRequestItem
import com.example.data.model.ReimbursementBill
import com.example.data.model.ReimbursementItem
import com.example.ui.components.SquadEmptyState
import com.example.ui.components.StatusPill
import com.example.ui.state.ShreyasUiState
import com.example.ui.theme.MonoFontFamily
import com.example.ui.theme.SquadCharcoal
import com.example.ui.theme.SquadError
import com.example.ui.theme.SquadGold
import com.example.ui.theme.SquadGoldMuted
import com.example.ui.theme.SquadOutlineSubtle
import com.example.ui.theme.SquadSurface
import com.example.ui.theme.SquadSurfaceElevated
import com.example.ui.theme.SquadTextMuted
import com.example.ui.theme.SquadTextSecondary
import com.example.ui.theme.SquadWhite
import com.example.util.PayslipPdfGenerator
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

// Exact PR #17 valid leave types
private val LeaveTypeOptions = listOf(
    "Casual Leave",
    "Sick Leave",
    "Earned Leave",
    "Comp-Off",
    "Unpaid Leave",
    "Other"
)

// Exact PR #17 valid general HR target teams
private val TargetTeamOptions = listOf("HR", "Manager", "Accounts", "Admin")

// Exact PR #17 valid reimbursement types
private val ReimbursementTypeOptions = listOf(
    "Travel",
    "Stay / Hotel",
    "Logistics",
    "Food & Per Diem",
    "Equipment Rental",
    "Local Conveyance",
    "Event Expense",
    "Other"
)

private val YyyyMmDdRegex = Regex("^\\d{4}-\\d{2}-\\d{2}$")

private fun calculateInclusiveDays(from: String, to: String): Int? {
    if (!YyyyMmDdRegex.matches(from) || !YyyyMmDdRegex.matches(to)) return null
    val fmt = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
        isLenient = false
        timeZone = TimeZone.getTimeZone("UTC")
    }
    return try {
        val d1 = fmt.parse(from) ?: return null
        val d2 = fmt.parse(to) ?: return null
        val diff = ((d2.time - d1.time) / 86_400_000L).toInt() + 1
        if (diff in 1..366) diff else null
    } catch (_: Exception) {
        null
    }
}

private fun defaultIstDateTimeIso(): String {
    val fmt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'+05:30'", Locale.US).apply {
        timeZone = TimeZone.getTimeZone("Asia/Kolkata")
    }
    return fmt.format(Date())
}

// ------------------------------------------------------------
// 1. Bank Details & Update Request Screen
// ------------------------------------------------------------

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BankDetailsScreen(
    uiState: ShreyasUiState,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onSubmitUpdate: (String, String, String, String, String, String, () -> Unit) -> Unit
) {
    val ws = uiState.workspace
    val employee = uiState.activeEmployee
    val requests = ws?.bankUpdateRequests.orEmpty()
    val hasPending = ws?.hasPendingBankUpdate == true

    var revealAccount by remember { mutableStateOf(false) }
    var holderName by remember(employee?.accountHolderName) { mutableStateOf(employee?.accountHolderName.orEmpty()) }
    var accountNumber by remember { mutableStateOf("") }
    var ifscCode by remember { mutableStateOf("") }
    var bankBranch by remember { mutableStateOf("") }
    var upiId by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(SquadCharcoal)
    ) {
        WorkspaceSubHeader(
            title = "Bank Details",
            subtitle = "Payroll disbursement account & update requests",
            onBack = onBack
        )

        PullToRefreshBox(
            isRefreshing = uiState.isWorkspaceLoading,
            onRefresh = onRefresh,
            modifier = Modifier.fillMaxSize()
        ) {
            LazyColumn(
                contentPadding = PaddingValues(horizontal = 20.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
                modifier = Modifier
                    .fillMaxSize()
                    .navigationBarsPadding()
            ) {
                // Current bank snapshot card
                item(key = "current_bank_card") {
                    Surface(
                        shape = RoundedCornerShape(20.dp),
                        color = SquadSurface,
                        border = BorderStroke(1.dp, SquadOutlineSubtle),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(18.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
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
                                    Icon(Icons.Rounded.AccountBalance, null, tint = SquadGold, modifier = Modifier.size(20.dp))
                                    Text("ACTIVE PAYROLL ACCOUNT", style = MaterialTheme.typography.labelSmall, color = SquadGold)
                                }
                                if (!employee?.accountNumber.isNullOrBlank()) {
                                    IconButton(
                                        onClick = { revealAccount = !revealAccount },
                                        modifier = Modifier.testTag("bank_reveal_toggle")
                                    ) {
                                        Icon(
                                            imageVector = if (revealAccount) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                            contentDescription = if (revealAccount) "Hide account number" else "Reveal account number",
                                            tint = SquadWhite
                                        )
                                    }
                                }
                            }

                            BankInfoLine("Account Holder", employee?.accountHolderName.orEmpty().ifBlank { "Not on file" })
                            BankInfoLine(
                                "Account Number",
                                when {
                                    employee?.accountNumber.isNullOrBlank() -> "Not on file"
                                    revealAccount -> employee!!.accountNumber
                                    else -> employee!!.maskedAccountNumber
                                },
                                mono = true
                            )
                            BankInfoLine("IFSC Code", employee?.ifscCode.orEmpty().ifBlank { "Not on file" }, mono = true)
                            if (!employee?.bankBranch.isNullOrBlank()) {
                                BankInfoLine("Branch", employee!!.bankBranch)
                            }
                            if (!employee?.upiId.isNullOrBlank()) {
                                BankInfoLine("UPI ID", employee!!.upiId, mono = true)
                            }
                        }
                    }
                }

                // Request update form
                item(key = "bank_update_form") {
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
                            Text("Request Bank Update", style = MaterialTheme.typography.titleMedium, color = SquadWhite)

                            if (hasPending) {
                                Surface(
                                    shape = RoundedCornerShape(12.dp),
                                    color = SquadGoldMuted,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Row(
                                        modifier = Modifier.padding(12.dp),
                                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Icon(Icons.Rounded.Info, null, tint = SquadGold, modifier = Modifier.size(18.dp))
                                        Text(
                                            text = "You already have a pending bank update request under Accounts review. Wait for it to be processed before submitting another.",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = SquadGold
                                        )
                                    }
                                }
                            } else {
                                OutlinedTextField(
                                    value = holderName,
                                    onValueChange = { if (it.length <= 200) holderName = it },
                                    label = { Text("Account Holder Name") },
                                    singleLine = true,
                                    colors = squadTextFieldColors(),
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier.fillMaxWidth().testTag("bank_holder_input")
                                )
                                OutlinedTextField(
                                    value = accountNumber,
                                    onValueChange = { if (it.length <= 200) accountNumber = it },
                                    label = { Text("New Account Number *") },
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                    colors = squadTextFieldColors(),
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier.fillMaxWidth().testTag("bank_account_input")
                                )
                                OutlinedTextField(
                                    value = ifscCode,
                                    onValueChange = { if (it.length <= 40) ifscCode = it.uppercase() },
                                    label = { Text("IFSC Code *") },
                                    singleLine = true,
                                    colors = squadTextFieldColors(),
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier.fillMaxWidth().testTag("bank_ifsc_input")
                                )
                                OutlinedTextField(
                                    value = bankBranch,
                                    onValueChange = { if (it.length <= 200) bankBranch = it },
                                    label = { Text("Bank & Branch (optional)") },
                                    singleLine = true,
                                    colors = squadTextFieldColors(),
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier.fillMaxWidth()
                                )
                                OutlinedTextField(
                                    value = upiId,
                                    onValueChange = { if (it.length <= 200) upiId = it },
                                    label = { Text("UPI ID (optional)") },
                                    singleLine = true,
                                    colors = squadTextFieldColors(),
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier.fillMaxWidth()
                                )
                                OutlinedTextField(
                                    value = message,
                                    onValueChange = { if (it.length <= 5000) message = it },
                                    label = { Text("Reason / Note for Accounts") },
                                    minLines = 2,
                                    colors = squadTextFieldColors(),
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier.fillMaxWidth()
                                )

                                Button(
                                    onClick = {
                                        onSubmitUpdate(
                                            holderName,
                                            accountNumber,
                                            ifscCode,
                                            bankBranch,
                                            upiId,
                                            message
                                        ) {
                                            accountNumber = ""
                                            ifscCode = ""
                                            bankBranch = ""
                                            upiId = ""
                                            message = ""
                                        }
                                    },
                                    enabled = !uiState.isSubmittingAction && accountNumber.isNotBlank() && ifscCode.isNotBlank(),
                                    colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal),
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(50.dp)
                                        .testTag("bank_submit_button")
                                ) {
                                    if (uiState.isSubmittingAction) {
                                        CircularProgressIndicator(color = SquadCharcoal, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                                    } else {
                                        Text("Submit for Accounts Approval", fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                    }
                }

                if (requests.isNotEmpty()) {
                    item(key = "bank_history_header") {
                        Text(
                            text = "UPDATE HISTORY",
                            style = MaterialTheme.typography.labelSmall,
                            color = SquadTextMuted,
                            modifier = Modifier.padding(top = 4.dp)
                        )
                    }
                    items(requests, key = { it.id }) { req ->
                        RequestHistoryCard(req, isFocused = uiState.focusedTargetId == req.id)
                    }
                }
            }
        }
    }
}

@Composable
private fun BankInfoLine(label: String, value: String, mono: Boolean = false) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(label, style = MaterialTheme.typography.bodySmall, color = SquadTextMuted)
        Text(
            text = value,
            style = if (mono) MaterialTheme.typography.bodySmall.copy(fontFamily = MonoFontFamily) else MaterialTheme.typography.bodySmall,
            color = SquadWhite
        )
    }
}

// ------------------------------------------------------------
// 2. Leave Requests Screen (No invented leave-balance API)
// ------------------------------------------------------------

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun LeaveRequestsScreen(
    uiState: ShreyasUiState,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onSubmitLeave: (String, String, String, String, () -> Unit) -> Unit
) {
    val requests = uiState.workspace?.leaveRequests.orEmpty()
    var showApplySheet by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(SquadCharcoal)
    ) {
        Column(Modifier.fillMaxSize()) {
            WorkspaceSubHeader(
                title = "Leave Requests",
                subtitle = "Apply for leave and track HR approval status",
                onBack = onBack
            )
            PullToRefreshBox(
                isRefreshing = uiState.isWorkspaceLoading,
                onRefresh = onRefresh,
                modifier = Modifier.fillMaxSize()
            ) {
                LazyColumn(
                    contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 12.dp, bottom = 96.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier
                        .fillMaxSize()
                        .navigationBarsPadding()
                        .testTag("leave_requests_list")
                ) {
                    if (requests.isEmpty()) {
                        item(key = "empty_leave") {
                            SquadEmptyState(
                                icon = Icons.Rounded.EventAvailable,
                                title = "No leave requests yet",
                                subtitle = "Tap + to submit a leave request for HR review."
                            )
                        }
                    } else {
                        items(requests, key = { it.id }) { req ->
                            RequestHistoryCard(req, isFocused = uiState.focusedTargetId == req.id)
                        }
                    }
                }
            }
        }

        FloatingActionButton(
            onClick = { showApplySheet = true },
            containerColor = SquadGold,
            contentColor = SquadCharcoal,
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .navigationBarsPadding()
                .padding(20.dp)
                .testTag("apply_leave_fab")
        ) {
            Icon(Icons.Rounded.Add, contentDescription = "Apply for leave")
        }
    }

    if (showApplySheet) {
        var selectedType by remember { mutableStateOf(LeaveTypeOptions.first()) }
        var fromDate by remember { mutableStateOf("") }
        var toDate by remember { mutableStateOf("") }
        var reason by remember { mutableStateOf("") }
        val calculatedDays = remember(fromDate, toDate) { calculateInclusiveDays(fromDate.trim(), toDate.trim()) }

        ModalBottomSheet(
            onDismissRequest = { showApplySheet = false },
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
                Text("Apply for Leave", style = MaterialTheme.typography.headlineSmall, color = SquadWhite)

                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    LeaveTypeOptions.forEach { option ->
                        FilterChip(
                            selected = selectedType == option,
                            onClick = { selectedType = option },
                            label = { Text(option) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = SquadGold,
                                selectedLabelColor = SquadCharcoal,
                                containerColor = SquadSurfaceElevated,
                                labelColor = SquadWhite
                            )
                        )
                    }
                }

                OutlinedTextField(
                    value = fromDate,
                    onValueChange = { if (it.length <= 10) fromDate = it },
                    label = { Text("From Date (YYYY-MM-DD) *") },
                    placeholder = { Text("2026-05-10") },
                    singleLine = true,
                    colors = squadTextFieldColors(),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().testTag("leave_from_input")
                )
                OutlinedTextField(
                    value = toDate,
                    onValueChange = { if (it.length <= 10) toDate = it },
                    label = { Text("To Date (YYYY-MM-DD) *") },
                    placeholder = { Text("2026-05-12") },
                    singleLine = true,
                    colors = squadTextFieldColors(),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().testTag("leave_to_input")
                )

                if (fromDate.isNotBlank() && toDate.isNotBlank()) {
                    Text(
                        text = if (calculatedDays != null) {
                            "Duration: $calculatedDays day${if (calculatedDays > 1) "s" else ""} (inclusive)"
                        } else {
                            "Enter valid YYYY-MM-DD dates (1 to 366 days inclusive)."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = if (calculatedDays != null) SquadGold else SquadError
                    )
                }

                OutlinedTextField(
                    value = reason,
                    onValueChange = { if (it.length <= 5000) reason = it },
                    label = { Text("Reason *") },
                    minLines = 3,
                    colors = squadTextFieldColors(),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().testTag("leave_reason_input")
                )

                Button(
                    onClick = {
                        onSubmitLeave(selectedType, fromDate.trim(), toDate.trim(), reason.trim()) {
                            showApplySheet = false
                        }
                    },
                    enabled = !uiState.isSubmittingAction && calculatedDays != null && reason.isNotBlank(),
                    colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp)
                        .testTag("submit_leave_button")
                ) {
                    if (uiState.isSubmittingAction) {
                        CircularProgressIndicator(color = SquadCharcoal, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                    } else {
                        Text("Submit Leave Request", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

// ------------------------------------------------------------
// 3. General HR Requests Screen
// ------------------------------------------------------------

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun HrRequestsScreen(
    uiState: ShreyasUiState,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onSubmitGeneralRequest: (String, String, String, () -> Unit) -> Unit
) {
    val requests = uiState.workspace?.generalRequests.orEmpty()
    var showNewSheet by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(SquadCharcoal)
    ) {
        Column(Modifier.fillMaxSize()) {
            WorkspaceSubHeader(
                title = "General HR Requests",
                subtitle = "Route tickets to HR, Manager, Accounts, or Admin",
                onBack = onBack
            )
            PullToRefreshBox(
                isRefreshing = uiState.isWorkspaceLoading,
                onRefresh = onRefresh,
                modifier = Modifier.fillMaxSize()
            ) {
                LazyColumn(
                    contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 12.dp, bottom = 96.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier
                        .fillMaxSize()
                        .navigationBarsPadding()
                        .testTag("hr_requests_list")
                ) {
                    if (requests.isEmpty()) {
                        item(key = "empty_hr_requests") {
                            SquadEmptyState(
                                icon = Icons.Rounded.SupportAgent,
                                title = "No HR requests raised",
                                subtitle = "Tap + to raise a request to HR, your Manager, Accounts, or Admin."
                            )
                        }
                    } else {
                        items(requests, key = { it.id }) { req ->
                            RequestHistoryCard(req, isFocused = uiState.focusedTargetId == req.id)
                        }
                    }
                }
            }
        }

        FloatingActionButton(
            onClick = { showNewSheet = true },
            containerColor = SquadGold,
            contentColor = SquadCharcoal,
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .navigationBarsPadding()
                .padding(20.dp)
                .testTag("new_hr_request_fab")
        ) {
            Icon(Icons.Rounded.Add, contentDescription = "New HR request")
        }
    }

    if (showNewSheet) {
        var selectedTeam by remember { mutableStateOf(TargetTeamOptions.first()) }
        var subject by remember { mutableStateOf("") }
        var message by remember { mutableStateOf("") }

        ModalBottomSheet(
            onDismissRequest = { showNewSheet = false },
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
                Text("New Request", style = MaterialTheme.typography.headlineSmall, color = SquadWhite)

                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    TargetTeamOptions.forEach { team ->
                        FilterChip(
                            selected = selectedTeam == team,
                            onClick = { selectedTeam = team },
                            label = { Text(team) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = SquadGold,
                                selectedLabelColor = SquadCharcoal,
                                containerColor = SquadSurfaceElevated,
                                labelColor = SquadWhite
                            )
                        )
                    }
                }

                OutlinedTextField(
                    value = subject,
                    onValueChange = { if (it.length <= 200) subject = it },
                    label = { Text("Subject *") },
                    singleLine = true,
                    colors = squadTextFieldColors(),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().testTag("hr_subject_input")
                )
                OutlinedTextField(
                    value = message,
                    onValueChange = { if (it.length <= 5000) message = it },
                    label = { Text("Details *") },
                    minLines = 3,
                    colors = squadTextFieldColors(),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().testTag("hr_message_input")
                )

                Button(
                    onClick = {
                        onSubmitGeneralRequest(selectedTeam, subject.trim(), message.trim()) {
                            showNewSheet = false
                        }
                    },
                    enabled = !uiState.isSubmittingAction && subject.isNotBlank() && message.isNotBlank(),
                    colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp)
                        .testTag("submit_hr_request_button")
                ) {
                    if (uiState.isSubmittingAction) {
                        CircularProgressIndicator(color = SquadCharcoal, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                    } else {
                        Text("Submit Request", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
private fun RequestHistoryCard(req: EmployeeRequestItem, isFocused: Boolean = false) {
    Surface(
        shape = RoundedCornerShape(20.dp),
        color = SquadSurface,
        border = BorderStroke(if (isFocused) 2.dp else 1.dp, if (isFocused) SquadGold else SquadOutlineSubtle),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    val heading = when (req.requestType) {
                        "leave" -> req.leaveType.ifBlank { "Leave Request" }
                        "bank-update" -> "Bank Details Update"
                        else -> req.subject.ifBlank { "General Request" }
                    }
                    Text(heading, style = MaterialTheme.typography.titleSmall, color = SquadWhite)
                    if (req.requestType == "leave" && req.leaveFromDate.isNotBlank()) {
                        val daysLabel = req.leaveDays?.let { d ->
                            val fmt = if (d % 1.0 == 0.0) d.toInt().toString() else d.toString()
                            " ($fmt d)"
                        }.orEmpty()
                        Text(
                            text = "${req.leaveFromDate} → ${req.leaveToDate}$daysLabel",
                            style = MaterialTheme.typography.bodySmall.copy(fontFamily = MonoFontFamily),
                            color = SquadGold
                        )
                    } else if (req.targetTeam.isNotBlank()) {
                        Text("Team: ${req.targetTeam}", style = MaterialTheme.typography.bodySmall, color = SquadGold)
                    }
                }
                StatusPill(status = req.status)
            }

            if (req.message.isNotBlank()) {
                Text(req.message, style = MaterialTheme.typography.bodyMedium, color = SquadTextSecondary)
            }

            val reqBank = req.requestedBankDetails
            if (req.requestType == "bank-update" && reqBank != null) {
                val masked = if (reqBank.accountNumber.length > 4) {
                    "•••• ${reqBank.accountNumber.takeLast(4)}"
                } else reqBank.accountNumber
                Text(
                    text = "Requested: ${reqBank.accountHolderName} • $masked • ${reqBank.ifscCode}",
                    style = MaterialTheme.typography.bodySmall.copy(fontFamily = MonoFontFamily),
                    color = SquadTextSecondary
                )
            }

            if (req.reviewRemarks.isNotBlank()) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = SquadSurfaceElevated,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = "Review remarks: ${req.reviewRemarks}",
                        style = MaterialTheme.typography.bodySmall,
                        color = SquadWhite,
                        modifier = Modifier.padding(10.dp)
                    )
                }
            }

            if (req.createdAt.isNotBlank()) {
                Text(
                    text = "Submitted ${req.createdAt.take(10)}",
                    style = MaterialTheme.typography.labelSmall,
                    color = SquadTextMuted
                )
            }
        }
    }
}

// ------------------------------------------------------------
// 4. Reimbursements Screen (Claims + Bills + Delete Pending)
// ------------------------------------------------------------

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun ReimbursementsScreen(
    uiState: ShreyasUiState,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onExportBill: (ReimbursementBill, Boolean) -> Unit,
    onDeletePendingClaim: (String) -> Unit,
    onSubmitReimbursement: (String, Double, String, String, String, String, List<Uri>, () -> Unit) -> Unit
) {
    val allClaims = uiState.workspace?.reimbursements.orEmpty()
    var statusFilter by remember { mutableStateOf("All") }
    val filteredClaims = remember(allClaims, statusFilter) {
        if (statusFilter == "All") allClaims
        else allClaims.filter { it.status.equals(statusFilter, ignoreCase = true) }
    }
    var showNewClaimSheet by remember { mutableStateOf(false) }
    var deletingClaimId by remember { mutableStateOf<String?>(null) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(SquadCharcoal)
    ) {
        Column(Modifier.fillMaxSize()) {
            WorkspaceSubHeader(
                title = "Reimbursements",
                subtitle = "Submit expense claims with bills & track payouts",
                onBack = onBack
            )
            if (uiState.isWorkingFile) {
                LinearProgressIndicator(
                    color = SquadGold,
                    trackColor = SquadSurfaceElevated,
                    modifier = Modifier.fillMaxWidth()
                )
            }

            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 4.dp)
            ) {
                listOf("All", "Pending", "Approved", "Rejected").forEach { status ->
                    FilterChip(
                        selected = statusFilter == status,
                        onClick = { statusFilter = status },
                        label = { Text(status) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = SquadGold,
                            selectedLabelColor = SquadCharcoal,
                            containerColor = SquadSurface,
                            labelColor = SquadTextSecondary
                        )
                    )
                }
            }

            PullToRefreshBox(
                isRefreshing = uiState.isWorkspaceLoading,
                onRefresh = onRefresh,
                modifier = Modifier.fillMaxSize()
            ) {
                LazyColumn(
                    contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 12.dp, bottom = 96.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier
                        .fillMaxSize()
                        .navigationBarsPadding()
                        .testTag("reimbursements_list")
                ) {
                    if (filteredClaims.isEmpty()) {
                        item(key = "empty_reimbursements") {
                            SquadEmptyState(
                                icon = Icons.Rounded.ReceiptLong,
                                title = if (statusFilter == "All") "No reimbursement claims" else "No $statusFilter claims",
                                subtitle = if (statusFilter == "All") {
                                    "Tap + to submit travel, stay, or event expenses with up to 4 bills."
                                } else {
                                    "Switch filters to view claims with other statuses."
                                }
                            )
                        }
                    } else {
                        items(filteredClaims, key = { it.id }) { claim ->
                            ReimbursementCard(
                                claim = claim,
                                isFocused = uiState.focusedTargetId == claim.id,
                                isWorkingFile = uiState.isWorkingFile,
                                onExportBill = onExportBill,
                                onRequestDelete = { deletingClaimId = claim.id }
                            )
                        }
                    }
                }
            }
        }

        FloatingActionButton(
            onClick = { showNewClaimSheet = true },
            containerColor = SquadGold,
            contentColor = SquadCharcoal,
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .navigationBarsPadding()
                .padding(20.dp)
                .testTag("new_reimbursement_fab")
        ) {
            Icon(Icons.Rounded.Add, contentDescription = "Submit reimbursement claim")
        }
    }

    if (deletingClaimId != null) {
        val targetId = deletingClaimId!!
        AlertDialog(
            onDismissRequest = { deletingClaimId = null },
            containerColor = SquadSurface,
            titleContentColor = SquadWhite,
            textContentColor = SquadTextSecondary,
            title = { Text("Remove pending claim?") },
            text = { Text("Only pending claims can be deleted. This removes the claim permanently from HRMS.") },
            confirmButton = {
                Button(
                    onClick = {
                        deletingClaimId = null
                        onDeletePendingClaim(targetId)
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = SquadError, contentColor = SquadWhite)
                ) {
                    Text("Remove", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { deletingClaimId = null }) {
                    Text("Cancel", color = SquadTextSecondary)
                }
            }
        )
    }

    if (showNewClaimSheet) {
        var selectedType by remember { mutableStateOf(ReimbursementTypeOptions.first()) }
        var amountText by remember { mutableStateOf("") }
        var eventName by remember { mutableStateOf("") }
        var expenseDateTime by remember { mutableStateOf(defaultIstDateTimeIso()) }
        var approvedBy by remember { mutableStateOf("") }
        var description by remember { mutableStateOf("") }
        val selectedBillUris = remember { mutableStateListOf<Uri>() }

        val documentPicker = rememberLauncherForActivityResult(
            contract = ActivityResultContracts.OpenMultipleDocuments()
        ) { uris ->
            if (uris.isNotEmpty()) {
                val remaining = (4 - selectedBillUris.size).coerceAtLeast(0)
                selectedBillUris.addAll(uris.take(remaining))
            }
        }

        val parsedAmount = amountText.trim().toDoubleOrNull()
        val amountValid = parsedAmount != null && parsedAmount > 0.0 && parsedAmount <= 10_000_000.0

        ModalBottomSheet(
            onDismissRequest = { showNewClaimSheet = false },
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
                Text("Submit Reimbursement", style = MaterialTheme.typography.headlineSmall, color = SquadWhite)

                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    ReimbursementTypeOptions.forEach { option ->
                        FilterChip(
                            selected = selectedType == option,
                            onClick = { selectedType = option },
                            label = { Text(option) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = SquadGold,
                                selectedLabelColor = SquadCharcoal,
                                containerColor = SquadSurfaceElevated,
                                labelColor = SquadWhite
                            )
                        )
                    }
                }

                OutlinedTextField(
                    value = amountText,
                    onValueChange = { amountText = it },
                    label = { Text("Amount (INR ₹) *") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    colors = squadTextFieldColors(),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().testTag("reimb_amount_input")
                )
                OutlinedTextField(
                    value = eventName,
                    onValueChange = { if (it.length <= 200) eventName = it },
                    label = { Text("Event / Trip Name *") },
                    singleLine = true,
                    colors = squadTextFieldColors(),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().testTag("reimb_event_input")
                )
                OutlinedTextField(
                    value = expenseDateTime,
                    onValueChange = { if (it.length <= 40) expenseDateTime = it },
                    label = { Text("Expense Date & Time (ISO) *") },
                    singleLine = true,
                    colors = squadTextFieldColors(),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().testTag("reimb_datetime_input")
                )
                OutlinedTextField(
                    value = approvedBy,
                    onValueChange = { if (it.length <= 200) approvedBy = it },
                    label = { Text("Pre-Approved By (optional)") },
                    singleLine = true,
                    colors = squadTextFieldColors(),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = description,
                    onValueChange = { if (it.length <= 2000) description = it },
                    label = { Text("Expense Description *") },
                    minLines = 2,
                    colors = squadTextFieldColors(),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().testTag("reimb_desc_input")
                )

                OutlinedButton(
                    onClick = {
                        documentPicker.launch(arrayOf("application/pdf", "image/jpeg", "image/png", "image/webp"))
                    },
                    enabled = selectedBillUris.size < 4,
                    border = BorderStroke(1.dp, SquadGold.copy(alpha = 0.5f)),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = SquadGold),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .testTag("reimb_attach_bills_button")
                ) {
                    Icon(Icons.Rounded.AttachFile, null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Attach Bills / Receipts (${selectedBillUris.size}/4)")
                }

                selectedBillUris.forEachIndexed { idx, uri ->
                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = SquadSurfaceElevated,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = uri.lastPathSegment?.substringAfterLast('/') ?: "Receipt ${idx + 1}",
                                style = MaterialTheme.typography.bodySmall,
                                color = SquadWhite,
                                modifier = Modifier.weight(1f)
                            )
                            IconButton(onClick = { selectedBillUris.removeAt(idx) }) {
                                Icon(Icons.Rounded.Close, contentDescription = "Remove receipt", tint = SquadTextMuted)
                            }
                        }
                    }
                }

                Button(
                    onClick = {
                        if (parsedAmount != null) {
                            onSubmitReimbursement(
                                selectedType,
                                parsedAmount,
                                eventName.trim(),
                                expenseDateTime.trim(),
                                approvedBy.trim(),
                                description.trim(),
                                selectedBillUris.toList()
                            ) {
                                showNewClaimSheet = false
                            }
                        }
                    },
                    enabled = !uiState.isSubmittingAction && amountValid && eventName.isNotBlank() && description.isNotBlank(),
                    colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp)
                        .testTag("submit_reimbursement_button")
                ) {
                    if (uiState.isSubmittingAction) {
                        CircularProgressIndicator(color = SquadCharcoal, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                    } else {
                        Text("Submit Claim", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
private fun ReimbursementCard(
    claim: ReimbursementItem,
    isFocused: Boolean = false,
    isWorkingFile: Boolean,
    onExportBill: (ReimbursementBill, Boolean) -> Unit,
    onRequestDelete: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(20.dp),
        color = SquadSurface,
        border = BorderStroke(if (isFocused) 2.dp else 1.dp, if (isFocused) SquadGold else SquadOutlineSubtle),
        modifier = Modifier
            .fillMaxWidth()
            .testTag("reimbursement_card_${claim.id}")
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(claim.type, style = MaterialTheme.typography.titleSmall, color = SquadWhite)
                    Text(
                        text = PayslipPdfGenerator.formatInr(claim.amount),
                        style = MaterialTheme.typography.titleMedium.copy(
                            fontFamily = MonoFontFamily,
                            fontWeight = FontWeight.Bold
                        ),
                        color = SquadGold
                    )
                }
                StatusPill(status = claim.status)
            }

            if (claim.eventName.isNotBlank()) {
                Text("Event: ${claim.eventName}", style = MaterialTheme.typography.bodySmall, color = SquadWhite)
            }
            if (claim.expenseDateTime.isNotBlank()) {
                Text("Date: ${claim.expenseDateTime.replace('T', ' ').take(19)}", style = MaterialTheme.typography.bodySmall, color = SquadTextSecondary)
            }
            if (claim.approvedBy.isNotBlank()) {
                Text("Approved by: ${claim.approvedBy}", style = MaterialTheme.typography.bodySmall, color = SquadTextSecondary)
            }
            if (claim.description.isNotBlank()) {
                Text(claim.description, style = MaterialTheme.typography.bodyMedium, color = SquadTextSecondary)
            }

            if (claim.reviewRemarks.isNotBlank()) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = SquadSurfaceElevated,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = "Remarks: ${claim.reviewRemarks}",
                        style = MaterialTheme.typography.bodySmall,
                        color = SquadWhite,
                        modifier = Modifier.padding(10.dp)
                    )
                }
            }

            if (claim.bills.isNotEmpty()) {
                HorizontalDivider(color = SquadOutlineSubtle)
                Text("ATTACHED RECEIPTS (${claim.bills.size})", style = MaterialTheme.typography.labelSmall, color = SquadTextMuted)
                claim.bills.forEach { bill ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = bill.fileName.ifBlank { "Receipt" },
                            style = MaterialTheme.typography.bodySmall,
                            color = SquadWhite,
                            modifier = Modifier.weight(1f)
                        )
                        Row {
                            IconButton(
                                onClick = { onExportBill(bill, false) },
                                enabled = !isWorkingFile
                            ) {
                                Icon(Icons.Rounded.Download, contentDescription = "View bill", tint = SquadGold)
                            }
                            IconButton(
                                onClick = { onExportBill(bill, true) },
                                enabled = !isWorkingFile
                            ) {
                                Icon(Icons.Rounded.Share, contentDescription = "Share bill", tint = SquadWhite)
                            }
                        }
                    }
                }
            }

            if (claim.status.equals("Pending", ignoreCase = true)) {
                HorizontalDivider(color = SquadOutlineSubtle)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.End
                ) {
                    TextButton(
                        onClick = onRequestDelete,
                        colors = ButtonDefaults.textButtonColors(contentColor = SquadError),
                        modifier = Modifier.testTag("delete_reimb_${claim.id}")
                    ) {
                        Icon(Icons.Rounded.Delete, null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text("Remove Pending Claim")
                    }
                }
            }
        }
    }
}
