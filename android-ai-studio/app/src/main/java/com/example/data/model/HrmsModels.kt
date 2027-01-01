package com.example.data.model

import androidx.compose.runtime.Immutable

sealed class ApiResult<out T> {
    data class Success<T>(val data: T) : ApiResult<T>()
    data class Error(
        val message: String,
        val statusCode: Int? = null,
        val isUnauthorized: Boolean = false,
        val isNetworkError: Boolean = false,
        val isRateLimited: Boolean = false,
        val isConflict: Boolean = false,
        val isGone: Boolean = false,
        val isPayloadTooLarge: Boolean = false
    ) : ApiResult<Nothing>()
}

@Immutable
data class EmployeeSession(
    val kind: String,
    val username: String,
    val employeeId: String,
    val displayName: String,
    val role: String = ""
)

@Immutable
data class EntityProjection(
    val id: String,
    val name: String,
    val legalName: String = "",
    val logoDataUrl: String = "",
    val address: String = ""
)

@Immutable
data class EmployeeProfile(
    val id: String,
    val squadId: String = "",
    val entity: String = "",
    val department: String = "",
    val designation: String = "",
    val employmentType: String = "",
    val status: String = "Active",
    val dpColor: String = "",
    val dpDataUrl: String = "",
    val firstName: String,
    val lastName: String = "",
    val nickname: String = "",
    val email: String = "",
    val companyEmail: String = "",
    val phone: String = "",
    val currentAddress: String = "",
    val emergencyContactName: String = "",
    val emergencyPhone: String = "",
    val bloodGroup: String = "",
    val joiningDate: String = "",
    val accountHolderName: String = "",
    val accountNumber: String = "",
    val ifscCode: String = "",
    val bankBranch: String = "",
    val upiId: String = ""
) {
    val fullName: String
        get() = listOf(firstName, lastName).filter { it.isNotBlank() }.joinToString(" ").ifBlank { firstName.ifBlank { id } }

    val maskedAccountNumber: String
        get() = when {
            accountNumber.isBlank() -> ""
            accountNumber.length <= 4 -> "•••• $accountNumber"
            else -> "•••• •••• ${accountNumber.takeLast(4)}"
        }
}

@Immutable
data class BankDetailsSnapshot(
    val accountHolderName: String = "",
    val accountNumber: String = "",
    val ifscCode: String = "",
    val bankBranch: String = "",
    val upiId: String = ""
)

@Immutable
data class PayslipLineItem(
    val id: String,
    val label: String,
    val amount: Double
)

@Immutable
data class PayslipItem(
    val id: String,
    val month: String,
    val payDate: String = "",
    val generatedAt: String = "",
    val status: String = "Pending",
    val paymentMode: String? = null,
    val transactionId: String? = null,
    val paymentConfirmedAt: String? = null,
    val paymentConfirmedBy: String? = null,
    val totalDaysInMonth: Double? = null,
    val workingDays: Double = 0.0,
    val paidDays: Double? = null,
    val lopDays: Double = 0.0,
    val grossSalary: Double = 0.0,
    val basicSalary: Double = 0.0,
    val hra: Double = 0.0,
    val otherAllowances: Double = 0.0,
    val employeePf: Double = 0.0,
    val employerPf: Double = 0.0,
    val tds: Double = 0.0,
    val pt: Double = 0.0,
    val lopDeduction: Double = 0.0,
    val advanceDeduction: Double = 0.0,
    val totalDeductions: Double = 0.0,
    val netSalary: Double = 0.0,
    val advanceSkipped: Boolean = false,
    val isFinalSettlement: Boolean = false,
    val additions: List<PayslipLineItem> = emptyList(),
    val customDeductions: List<PayslipLineItem> = emptyList(),
    val entityName: String? = null,
    val entityLegalName: String? = null,
    val entityAddress: String? = null,
    val entityLogoDataUrl: String? = null,
    val entitySignatoryName: String? = null,
    val entitySignatoryDesignation: String? = null,
    val entitySignatoryEmail: String? = null,
    val entityStampDataUrl: String? = null,
    val entitySignatureDataUrl: String? = null
)

@Immutable
data class InsuranceInfo(
    val provider: String = "",
    val policyNumber: String = "",
    val memberId: String = "",
    val planType: String = "",
    val validFrom: String = "",
    val validTill: String = "",
    val tpaContact: String = "",
    val insuredName: String = "",
    val gender: String = "",
    val supportEmail: String = "",
    val sumInsured: Double = 0.0,
    val age: Int? = null,
    val cardFileName: String = "",
    val cardMimeType: String = "",
    val cardUploadedAt: String = "",
    val cardDataUrl: String = ""
)

@Immutable
data class DocumentItem(
    val id: String,
    val name: String,
    val docNumber: String = "",
    val category: String = "Other",
    val fileName: String = "",
    val fileType: String = "",
    val fileDataUrl: String = "",
    val uploadedAt: String = ""
)

@Immutable
data class AssetPhoto(
    val id: String,
    val name: String,
    val dataUrl: String
)

@Immutable
data class AssetItem(
    val id: String,
    val assetType: String = "",
    val assetName: String = "",
    val serialNumber: String = "",
    val simNumber: String = "",
    val mobileNumber: String = "",
    val carrier: String = "",
    val givenDate: String = "",
    val photos: List<AssetPhoto> = emptyList(),
    val remarks: String = "",
    val status: String = "Assigned",
    val handoverDate: String = "",
    val handoverNotes: String = ""
)

@Immutable
data class EmployeeRequestItem(
    val id: String,
    val employeeId: String = "",
    val squadId: String = "",
    val employeeName: String = "",
    val entity: String = "",
    val department: String = "",
    val requestType: String, // bank-update | leave | general
    val targetTeam: String = "",
    val subject: String = "",
    val message: String = "",
    val status: String = "Pending", // Pending | Approved | Rejected
    val createdAt: String = "",
    val updatedAt: String = "",
    val reviewRemarks: String = "",
    val reviewedAt: String = "",
    val currentBankDetails: BankDetailsSnapshot? = null,
    val requestedBankDetails: BankDetailsSnapshot? = null,
    val leaveType: String = "",
    val leaveFromDate: String = "",
    val leaveToDate: String = "",
    val leaveDays: Double? = null
)

@Immutable
data class ReimbursementBill(
    val id: String = "",
    val fileName: String,
    val fileType: String,
    val dataUrl: String,
    val uploadedAt: String = ""
)

@Immutable
data class ReimbursementItem(
    val id: String,
    val employeeId: String = "",
    val squadId: String = "",
    val employeeName: String = "",
    val entity: String = "",
    val department: String = "",
    val type: String = "Other",
    val amount: Double = 0.0,
    val description: String = "",
    val eventName: String = "",
    val expenseDateTime: String = "",
    val approvedBy: String = "",
    val bills: List<ReimbursementBill> = emptyList(),
    val status: String = "Pending",
    val createdAt: String = "",
    val updatedAt: String = "",
    val reviewRemarks: String = "",
    val reviewedAt: String = ""
)

@Immutable
data class WorkspaceSnapshot(
    val employee: EmployeeProfile,
    val entities: List<EntityProjection> = emptyList(),
    val payslips: List<PayslipItem> = emptyList(),
    val insurance: InsuranceInfo? = null,
    val documents: List<DocumentItem> = emptyList(),
    val assets: List<AssetItem> = emptyList(),
    val employeeRequests: List<EmployeeRequestItem> = emptyList(),
    val reimbursements: List<ReimbursementItem> = emptyList(),
    val updatedAt: String = ""
) {
    val bankUpdateRequests: List<EmployeeRequestItem>
        get() = employeeRequests.filter { it.requestType == "bank-update" }

    val leaveRequests: List<EmployeeRequestItem>
        get() = employeeRequests.filter { it.requestType == "leave" }

    val generalRequests: List<EmployeeRequestItem>
        get() = employeeRequests.filter { it.requestType == "general" }

    val hasPendingBankUpdate: Boolean
        get() = bankUpdateRequests.any { it.status.equals("Pending", ignoreCase = true) }

    val matchingEntity: EntityProjection?
        get() = entities.firstOrNull { it.name.equals(employee.entity, ignoreCase = true) } ?: entities.firstOrNull()
}

@Immutable
data class SocialMeta(
    val bio: String = "",
    val cover: String = "",
    val followers: Int = 0,
    val following: Int = 0
)

@Immutable
data class DirectoryMember(
    val id: String,
    val name: String,
    val username: String = "",
    val designation: String = "",
    val department: String = "",
    val company: String = "",
    val photo: String = "",
    val email: String = "",
    val whatsapp: String = "",
    val birthday: Boolean = false,
    val anniversary: Boolean = false,
    val joined: String = "",
    val role: String = "",
    val social: SocialMeta = SocialMeta()
) {
    val firstName: String
        get() = name.substringBefore(" ").ifBlank { name }

    val displayHandle: String
        get() = username.trim().removePrefix("@").ifBlank {
            email.substringBefore("@").trim().lowercase()
        }
}

@Immutable
data class PostMedia(
    val id: String,
    val mime: String,
    val url: String
) {
    val isVideo: Boolean
        get() = mime.startsWith("video/", ignoreCase = true)
}

@Immutable
data class PollOptionResult(
    val option: String,
    val count: Int
)

@Immutable
data class PostComment(
    val id: String,
    val authorId: String,
    val text: String,
    val createdAt: String,
    val replyTo: String? = null
)

@Immutable
data class RepostSnapshot(
    val id: String,
    val authorId: String,
    val text: String = "",
    val image: String = "",
    val media: List<PostMedia> = emptyList()
)

@Immutable
data class SquadPost(
    val id: String,
    val authorId: String,
    val official: Boolean = false,
    val pinned: Boolean = false,
    val text: String = "",
    val image: String = "",
    val media: List<PostMedia> = emptyList(),
    val tags: List<String> = emptyList(),
    val options: List<String> = emptyList(),
    val story: Boolean = false,
    val createdAt: String = "",
    val expires: String = "",
    val likes: Int = 0,
    val liked: Boolean = false,
    val saved: Boolean = false,
    val reactions: Map<String, Int> = emptyMap(),
    val myReaction: String? = null,
    val poll: List<PollOptionResult> = emptyList(),
    val myVote: String? = null,
    val comments: List<PostComment> = emptyList(),
    val repostOf: String? = null,
    val repost: RepostSnapshot? = null,
    val authorName: String = "",
    val authorUsername: String = "",
    val authorPhoto: String = "",
    val authorRole: String = "",
    val isLocalEphemeral: Boolean = false,
    val expiresAtMillis: Long = 0L
) {
    val isStoryItem: Boolean
        get() = isLocalEphemeral || (!official && (story || expires.isNotBlank()))

    val isAdminFeedPost: Boolean
        get() = !isStoryItem && (
            official ||
                authorId.equals("official", ignoreCase = true) ||
                authorId.equals("admin", ignoreCase = true) ||
                authorId.equals("superadmin", ignoreCase = true) ||
                authorRole.contains("admin", ignoreCase = true)
            )

    val isEligibleForRepost: Boolean
        get() = !isStoryItem && repostOf.isNullOrBlank() && expires.isBlank()

    val hasVideo: Boolean
        get() = media.any { it.isVideo } || (repost?.media?.any { it.isVideo } == true)
}

@Immutable
data class NotificationItem(
    val id: String,
    val title: String,
    val text: String,
    val createdAt: String = "",
    val route: String = "",
    val targetId: String = "",
    val read: Boolean = false,
    val image: String = "",
    val link: String = "",
    val kind: String = "",
    val archivedAt: String = "",
    val historyHidden: Boolean = false,
    val engagement: Boolean = false
)

@Immutable
data class AdminAnnouncement(
    val id: String,
    val kind: String = "notification", // notification | popup | banner
    val title: String = "",
    val text: String = "",
    val image: String = "",
    val link: String = "",
    val route: String = "",
    val target: String = "all",
    val value: String = "",
    val start: String = "",
    val end: String = "",
    val frequency: String = "once", // once | daily | launch
    val pinned: Boolean = false,
    val enabled: Boolean = true,
    val push: Boolean = false,
    val createdAt: String = ""
)

@Immutable
data class SquadSettings(
    val version: String = "",
    val url: String = "",
    val notes: String = "",
    val mandatory: Boolean = false,
    val posting: Boolean = true,
    val pushConfigured: Boolean = false,
    val employeeFeedPosting: Boolean = false
)

@Immutable
data class SquadSnapshot(
    val people: List<DirectoryMember> = emptyList(),
    val notifications: List<NotificationItem> = emptyList(),
    val following: Set<String> = emptySet(),
    val followers: Set<String> = emptySet(),
    val announcements: List<AdminAnnouncement> = emptyList(),
    val settings: SquadSettings = SquadSettings(),
    val posts: List<SquadPost> = emptyList(),
    val blocked: Set<String> = emptySet()
) {
    val unreadCount: Int
        get() = notifications.count { !it.read }
}
