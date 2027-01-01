package com.example.ui.screens

import android.content.Context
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Devices
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.HealthAndSafety
import androidx.compose.material.icons.rounded.PictureAsPdf
import androidx.compose.material.icons.rounded.Print
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.example.R
import com.example.data.model.AssetItem
import com.example.data.model.DocumentItem
import com.example.data.model.InsuranceInfo
import com.example.data.model.PayslipItem
import com.example.ui.components.SquadEmptyState
import com.example.ui.components.StatusPill
import com.example.ui.state.PayslipActionMode
import com.example.ui.state.ShreyasUiState
import com.example.ui.theme.MonoFontFamily
import com.example.ui.theme.SquadCharcoal
import com.example.ui.theme.SquadError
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
import com.example.util.PayslipPdfGenerator

@Composable
fun WorkspaceSubHeader(
    title: String,
    subtitle: String? = null,
    onBack: () -> Unit,
    trailing: (@Composable () -> Unit)? = null
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .statusBarsPadding()
            .padding(start = 8.dp, end = 16.dp, top = 8.dp, bottom = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        IconButton(
            onClick = onBack,
            modifier = Modifier.testTag("subscreen_back_button")
        ) {
            Icon(
                imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                contentDescription = stringResource(R.string.cd_back),
                tint = SquadWhite
            )
        }
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleLarge,
                color = SquadWhite,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            if (!subtitle.isNullOrBlank()) {
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = SquadTextSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
        if (trailing != null) {
            trailing()
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PayslipsScreen(
    uiState: ShreyasUiState,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onExportPayslip: (Context, PayslipItem, PayslipActionMode) -> Unit
) {
    val context = LocalContext.current
    val payslips = uiState.workspace?.payslips.orEmpty()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(SquadCharcoal)
    ) {
        WorkspaceSubHeader(
            title = "Payslips",
            subtitle = "Official HRMS salary statements (INR)",
            onBack = onBack
        )
        if (uiState.isWorkingFile) {
            LinearProgressIndicator(
                color = SquadGold,
                trackColor = SquadSurfaceElevated,
                modifier = Modifier.fillMaxWidth()
            )
        }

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
                    .testTag("payslips_list")
            ) {
                if (payslips.isEmpty()) {
                    item(key = "empty_payslips") {
                        SquadEmptyState(
                            icon = Icons.Rounded.ReceiptLong,
                            title = "No payslips published yet",
                            subtitle = "Your monthly salary statements will appear here once payroll is processed."
                        )
                    }
                } else {
                    items(payslips, key = { it.id }) { slip ->
                        PayslipCard(
                            slip = slip,
                            isFocused = uiState.focusedTargetId == slip.id,
                            isWorkingFile = uiState.isWorkingFile,
                            onOpenPdf = { onExportPayslip(context, slip, PayslipActionMode.OPEN) },
                            onPrint = { onExportPayslip(context, slip, PayslipActionMode.PRINT) },
                            onShare = { onExportPayslip(context, slip, PayslipActionMode.SHARE) }
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun PayslipCard(
    slip: PayslipItem,
    isFocused: Boolean = false,
    isWorkingFile: Boolean,
    onOpenPdf: () -> Unit,
    onPrint: () -> Unit,
    onShare: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(20.dp),
        color = SquadSurface,
        border = BorderStroke(if (isFocused) 2.dp else 1.dp, if (isFocused) SquadGold else SquadOutlineSubtle),
        modifier = Modifier
            .fillMaxWidth()
            .testTag("payslip_card_${slip.id}")
    ) {
        Column(
            modifier = Modifier.padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = slip.month.ifBlank { "Payroll Statement" },
                            style = MaterialTheme.typography.titleMedium,
                            color = SquadWhite
                        )
                        if (slip.isFinalSettlement) {
                            StatusPill("Final Settlement")
                        }
                    }
                    val meta = listOfNotNull(
                        slip.payDate.takeIf { it.isNotBlank() }?.let { "Pay date: $it" },
                        slip.paymentMode?.takeIf { it.isNotBlank() }
                    ).joinToString(" • ")
                    if (meta.isNotBlank()) {
                        Text(meta, style = MaterialTheme.typography.bodySmall, color = SquadTextSecondary)
                    }
                }
                StatusPill(status = slip.status)
            }

            // Highlight Net Pay (stored INR amount — never recomputed)
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = SquadSurfaceElevated,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text("NET SALARY", style = MaterialTheme.typography.labelSmall, color = SquadTextMuted)
                        Text(
                            text = PayslipPdfGenerator.formatInr(slip.netSalary),
                            style = MaterialTheme.typography.headlineSmall.copy(
                                fontFamily = MonoFontFamily,
                                fontWeight = FontWeight.Bold
                            ),
                            color = SquadGold
                        )
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text("GROSS", style = MaterialTheme.typography.labelSmall, color = SquadTextMuted)
                        Text(
                            text = PayslipPdfGenerator.formatInr(slip.grossSalary),
                            style = MaterialTheme.typography.titleSmall.copy(fontFamily = MonoFontFamily),
                            color = SquadWhite
                        )
                    }
                }
            }

            // Attendance summary
            val paidDaysText = slip.paidDays?.let { formatDays(it) } ?: "—"
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text("Working: ${formatDays(slip.workingDays)} d", style = MaterialTheme.typography.labelMedium, color = SquadTextSecondary)
                Text("Paid: $paidDaysText d", style = MaterialTheme.typography.labelMedium, color = SquadSuccess)
                Text("LOP: ${formatDays(slip.lopDays)} d", style = MaterialTheme.typography.labelMedium, color = if (slip.lopDays > 0) SquadError else SquadTextMuted)
            }

            HorizontalDivider(color = SquadOutlineSubtle)

            // Earnings
            Text("EARNINGS", style = MaterialTheme.typography.labelSmall, color = SquadTextMuted)
            PayslipAmountRow("Basic Salary", slip.basicSalary)
            if (slip.hra != 0.0) PayslipAmountRow("HRA", slip.hra)
            if (slip.otherAllowances != 0.0) PayslipAmountRow("Other Allowances", slip.otherAllowances)
            slip.additions.forEach { add ->
                PayslipAmountRow(add.label, add.amount)
            }

            // Deductions
            Text("DEDUCTIONS", style = MaterialTheme.typography.labelSmall, color = SquadTextMuted)
            if (slip.employeePf != 0.0) PayslipAmountRow("Employee PF", slip.employeePf, isDeduction = true)
            if (slip.employerPf != 0.0) PayslipAmountRow("Employer PF (Info)", slip.employerPf)
            if (slip.tds != 0.0) PayslipAmountRow("TDS", slip.tds, isDeduction = true)
            if (slip.pt != 0.0) PayslipAmountRow("Professional Tax", slip.pt, isDeduction = true)
            if (slip.lopDeduction != 0.0) PayslipAmountRow("LOP Deduction", slip.lopDeduction, isDeduction = true)
            if (slip.advanceDeduction != 0.0) PayslipAmountRow("Advance Deduction", slip.advanceDeduction, isDeduction = true)
            slip.customDeductions.forEach { ded ->
                PayslipAmountRow(ded.label, ded.amount, isDeduction = true)
            }
            PayslipAmountRow("Total Deductions", slip.totalDeductions, isDeduction = true, emphasized = true)

            if (!slip.transactionId.isNullOrBlank()) {
                Text(
                    text = "Ref / UTR: ${slip.transactionId}",
                    style = MaterialTheme.typography.labelSmall.copy(fontFamily = MonoFontFamily),
                    color = SquadTextMuted
                )
            }

            // Local official PDF actions
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Button(
                    onClick = onOpenPdf,
                    enabled = !isWorkingFile,
                    colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp)
                        .testTag("payslip_open_pdf_${slip.id}")
                ) {
                    Icon(Icons.Rounded.PictureAsPdf, null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Open PDF", fontWeight = FontWeight.Bold)
                }
                OutlinedButton(
                    onClick = onPrint,
                    enabled = !isWorkingFile,
                    border = BorderStroke(1.dp, SquadOutlineSubtle),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = SquadWhite),
                    shape = RoundedCornerShape(14.dp),
                    contentPadding = PaddingValues(horizontal = 12.dp),
                    modifier = Modifier
                        .height(48.dp)
                        .testTag("payslip_print_${slip.id}")
                ) {
                    Icon(Icons.Rounded.Print, contentDescription = "Print payslip", modifier = Modifier.size(18.dp))
                }
                OutlinedButton(
                    onClick = onShare,
                    enabled = !isWorkingFile,
                    border = BorderStroke(1.dp, SquadOutlineSubtle),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = SquadWhite),
                    shape = RoundedCornerShape(14.dp),
                    contentPadding = PaddingValues(horizontal = 12.dp),
                    modifier = Modifier
                        .height(48.dp)
                        .testTag("payslip_share_${slip.id}")
                ) {
                    Icon(Icons.Rounded.Share, contentDescription = "Share payslip", modifier = Modifier.size(18.dp))
                }
            }
        }
    }
}

@Composable
private fun PayslipAmountRow(
    label: String,
    amount: Double,
    isDeduction: Boolean = false,
    emphasized: Boolean = false
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(
            text = label,
            style = if (emphasized) MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold) else MaterialTheme.typography.bodySmall,
            color = if (emphasized) SquadWhite else SquadTextSecondary
        )
        Text(
            text = (if (isDeduction && amount > 0) "−" else "") + PayslipPdfGenerator.formatInr(amount),
            style = (if (emphasized) MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold) else MaterialTheme.typography.bodySmall)
                .copy(fontFamily = MonoFontFamily),
            color = if (isDeduction && amount > 0) SquadError else SquadWhite
        )
    }
}

private fun formatDays(d: Double): String = if (d % 1.0 == 0.0) d.toInt().toString() else String.format("%.1f", d)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun InsuranceScreen(
    uiState: ShreyasUiState,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onExportInsuranceCard: (InsuranceInfo, Boolean) -> Unit
) {
    val insurance = uiState.workspace?.insurance

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(SquadCharcoal)
    ) {
        WorkspaceSubHeader(
            title = "Insurance & e-Card",
            subtitle = "Employee health coverage & digital e-card",
            onBack = onBack
        )
        if (uiState.isWorkingFile) {
            LinearProgressIndicator(
                color = SquadGold,
                trackColor = SquadSurfaceElevated,
                modifier = Modifier.fillMaxWidth()
            )
        }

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
                if (insurance == null || (insurance.provider.isBlank() && insurance.policyNumber.isBlank() && insurance.cardDataUrl.isBlank())) {
                    item(key = "empty_insurance") {
                        SquadEmptyState(
                            icon = Icons.Rounded.HealthAndSafety,
                            title = "No insurance record found",
                            subtitle = "Contact HR if your group health policy details have not been added yet."
                        )
                    }
                } else {
                    item(key = "insurance_policy_card") {
                        Surface(
                            shape = RoundedCornerShape(20.dp),
                            color = SquadSurface,
                            border = BorderStroke(1.dp, SquadGold.copy(alpha = 0.35f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(20.dp),
                                verticalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    Surface(
                                        shape = RoundedCornerShape(12.dp),
                                        color = SquadGoldMuted,
                                        modifier = Modifier.size(42.dp)
                                    ) {
                                        Box(contentAlignment = Alignment.Center) {
                                            Icon(Icons.Rounded.Shield, null, tint = SquadGold, modifier = Modifier.size(22.dp))
                                        }
                                    }
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = insurance.provider.ifBlank { "Group Health Insurance" },
                                            style = MaterialTheme.typography.titleMedium,
                                            color = SquadWhite
                                        )
                                        if (insurance.planType.isNotBlank()) {
                                            Text(insurance.planType, style = MaterialTheme.typography.bodySmall, color = SquadGold)
                                        }
                                    }
                                }

                                if (insurance.sumInsured > 0.0) {
                                    Surface(
                                        shape = RoundedCornerShape(14.dp),
                                        color = SquadSurfaceElevated,
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(Modifier.padding(14.dp)) {
                                            Text("SUM INSURED", style = MaterialTheme.typography.labelSmall, color = SquadTextMuted)
                                            Text(
                                                text = PayslipPdfGenerator.formatInr(insurance.sumInsured),
                                                style = MaterialTheme.typography.headlineSmall.copy(
                                                    fontFamily = MonoFontFamily,
                                                    fontWeight = FontWeight.Bold
                                                ),
                                                color = SquadGold
                                            )
                                        }
                                    }
                                }

                                KeyValueGridRow("Policy Number", insurance.policyNumber, mono = true)
                                KeyValueGridRow("Member ID", insurance.memberId, mono = true)
                                KeyValueGridRow("Insured Name", insurance.insuredName)
                                val demographics = listOfNotNull(
                                    insurance.gender.takeIf { it.isNotBlank() },
                                    insurance.age?.let { "$it yrs" }
                                ).joinToString(" • ")
                                KeyValueGridRow("Member Info", demographics)
                                val validity = listOf(insurance.validFrom, insurance.validTill)
                                    .filter { it.isNotBlank() }
                                    .joinToString(" → ")
                                KeyValueGridRow("Validity", validity)
                                KeyValueGridRow("TPA Contact", insurance.tpaContact)
                                KeyValueGridRow("Support Email", insurance.supportEmail)

                                HorizontalDivider(color = SquadOutlineSubtle)

                                if (insurance.cardDataUrl.isNotBlank()) {
                                    if (insurance.cardFileName.isNotBlank()) {
                                        Text(
                                            text = "e-Card: ${insurance.cardFileName}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = SquadTextSecondary
                                        )
                                    }
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        Button(
                                            onClick = { onExportInsuranceCard(insurance, false) },
                                            enabled = !uiState.isWorkingFile,
                                            colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal),
                                            shape = RoundedCornerShape(14.dp),
                                            modifier = Modifier
                                                .weight(1f)
                                                .height(48.dp)
                                                .testTag("download_insurance_card_button")
                                        ) {
                                            Icon(Icons.Rounded.Download, null, modifier = Modifier.size(18.dp))
                                            Spacer(Modifier.width(6.dp))
                                            Text("View / Download e-Card", fontWeight = FontWeight.Bold)
                                        }
                                        OutlinedButton(
                                            onClick = { onExportInsuranceCard(insurance, true) },
                                            enabled = !uiState.isWorkingFile,
                                            border = BorderStroke(1.dp, SquadOutlineSubtle),
                                            colors = ButtonDefaults.outlinedButtonColors(contentColor = SquadWhite),
                                            shape = RoundedCornerShape(14.dp),
                                            modifier = Modifier
                                                .height(48.dp)
                                                .testTag("share_insurance_card_button")
                                        ) {
                                            Icon(Icons.Rounded.Share, contentDescription = "Share e-Card", modifier = Modifier.size(18.dp))
                                        }
                                    }
                                } else {
                                    Text(
                                        text = "Insurance card not available yet.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = SquadTextMuted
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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DocumentsScreen(
    uiState: ShreyasUiState,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onExportDocument: (DocumentItem, Boolean) -> Unit
) {
    val documents = uiState.workspace?.documents.orEmpty()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(SquadCharcoal)
    ) {
        WorkspaceSubHeader(
            title = "Documents",
            subtitle = "Official HR files & identity records",
            onBack = onBack
        )
        if (uiState.isWorkingFile) {
            LinearProgressIndicator(
                color = SquadGold,
                trackColor = SquadSurfaceElevated,
                modifier = Modifier.fillMaxWidth()
            )
        }

        PullToRefreshBox(
            isRefreshing = uiState.isWorkspaceLoading,
            onRefresh = onRefresh,
            modifier = Modifier.fillMaxSize()
        ) {
            LazyColumn(
                contentPadding = PaddingValues(horizontal = 20.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier
                    .fillMaxSize()
                    .navigationBarsPadding()
                    .testTag("documents_list")
            ) {
                if (documents.isEmpty()) {
                    item(key = "empty_docs") {
                        SquadEmptyState(
                            icon = Icons.Rounded.FolderOpen,
                            title = "No documents uploaded",
                            subtitle = "Letters, IDs, and HR documents attached to your profile will appear here."
                        )
                    }
                } else {
                    items(documents, key = { it.id }) { doc ->
                        DocumentRowCard(
                            doc = doc,
                            isWorkingFile = uiState.isWorkingFile,
                            onOpen = { onExportDocument(doc, false) },
                            onShare = { onExportDocument(doc, true) }
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun DocumentRowCard(
    doc: DocumentItem,
    isWorkingFile: Boolean,
    onOpen: () -> Unit,
    onShare: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(20.dp),
        color = SquadSurface,
        border = BorderStroke(1.dp, SquadOutlineSubtle),
        modifier = Modifier
            .fillMaxWidth()
            .testTag("document_card_${doc.id}")
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(doc.name, style = MaterialTheme.typography.titleSmall, color = SquadWhite)
                    if (doc.docNumber.isNotBlank()) {
                        Text(
                            text = "No: ${doc.docNumber}",
                            style = MaterialTheme.typography.labelSmall.copy(fontFamily = MonoFontFamily),
                            color = SquadGold
                        )
                    }
                    val meta = listOf(doc.category, doc.fileName, doc.uploadedAt.take(10))
                        .filter { it.isNotBlank() }
                        .joinToString(" • ")
                    if (meta.isNotBlank()) {
                        Text(meta, style = MaterialTheme.typography.bodySmall, color = SquadTextSecondary)
                    }
                }
                if (doc.fileDataUrl.isBlank()) {
                    StatusPill("Metadata only")
                }
            }

            if (doc.fileDataUrl.isNotBlank()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Button(
                        onClick = onOpen,
                        enabled = !isWorkingFile,
                        colors = ButtonDefaults.buttonColors(containerColor = SquadGold, contentColor = SquadCharcoal),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                    ) {
                        Icon(Icons.Rounded.Download, null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Open File", fontWeight = FontWeight.Bold)
                    }
                    OutlinedButton(
                        onClick = onShare,
                        enabled = !isWorkingFile,
                        border = BorderStroke(1.dp, SquadOutlineSubtle),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = SquadWhite),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.height(48.dp)
                    ) {
                        Icon(Icons.Rounded.Share, contentDescription = "Share document", modifier = Modifier.size(18.dp))
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AssetsScreen(
    uiState: ShreyasUiState,
    onBack: () -> Unit,
    onRefresh: () -> Unit
) {
    val assets = uiState.workspace?.assets.orEmpty()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(SquadCharcoal)
    ) {
        WorkspaceSubHeader(
            title = "Assigned Assets",
            subtitle = "Company hardware, SIMs, and equipment",
            onBack = onBack
        )

        PullToRefreshBox(
            isRefreshing = uiState.isWorkspaceLoading,
            onRefresh = onRefresh,
            modifier = Modifier.fillMaxSize()
        ) {
            LazyColumn(
                contentPadding = PaddingValues(horizontal = 20.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier
                    .fillMaxSize()
                    .navigationBarsPadding()
                    .testTag("assets_list")
            ) {
                if (assets.isEmpty()) {
                    item(key = "empty_assets") {
                        SquadEmptyState(
                            icon = Icons.Rounded.Devices,
                            title = "No assets assigned",
                            subtitle = "Laptops, phones, SIM cards, or gear assigned to you will appear here."
                        )
                    }
                } else {
                    items(assets, key = { it.id }) { asset ->
                        AssetCard(asset)
                    }
                }
            }
        }
    }
}

@Composable
private fun AssetCard(asset: AssetItem) {
    Surface(
        shape = RoundedCornerShape(20.dp),
        color = SquadSurface,
        border = BorderStroke(1.dp, SquadOutlineSubtle),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = asset.assetName.ifBlank { asset.assetType.ifBlank { "Company Asset" } },
                        style = MaterialTheme.typography.titleMedium,
                        color = SquadWhite
                    )
                    if (asset.assetType.isNotBlank()) {
                        Text(asset.assetType, style = MaterialTheme.typography.bodySmall, color = SquadGold)
                    }
                }
                StatusPill(status = asset.status)
            }

            KeyValueGridRow("Serial Number", asset.serialNumber, mono = true)
            KeyValueGridRow("SIM Number", asset.simNumber, mono = true)
            KeyValueGridRow("Mobile Number", asset.mobileNumber, mono = true)
            KeyValueGridRow("Carrier", asset.carrier)
            KeyValueGridRow("Assigned Date", asset.givenDate)
            KeyValueGridRow("Handover Date", asset.handoverDate)
            KeyValueGridRow("Remarks", asset.remarks)
            KeyValueGridRow("Handover Notes", asset.handoverNotes)

            if (asset.photos.isNotEmpty()) {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    items(asset.photos, key = { it.id }) { photo ->
                        val model = remember(photo.dataUrl) { DataUriHelper.toCoilImageModel(photo.dataUrl) }
                        if (model != null) {
                            AsyncImage(
                                model = model,
                                contentDescription = photo.name.ifBlank { "Asset photo" },
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(96.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(SquadSurfaceElevated)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun KeyValueGridRow(
    label: String,
    value: String,
    mono: Boolean = false
) {
    if (value.isBlank()) return
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.Top
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall,
            color = SquadTextMuted,
            modifier = Modifier.padding(end = 12.dp)
        )
        Text(
            text = value,
            style = if (mono) MaterialTheme.typography.bodySmall.copy(fontFamily = MonoFontFamily) else MaterialTheme.typography.bodySmall,
            color = SquadWhite
        )
    }
}
