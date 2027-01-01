package com.example.ui.state

import android.content.Context
import android.net.Uri
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.example.BuildConfig
import com.example.data.model.AdminAnnouncement
import com.example.data.model.ApiResult
import com.example.data.model.BankDetailsSnapshot
import com.example.data.model.DirectoryMember
import com.example.data.model.DocumentItem
import com.example.data.model.EmployeeProfile
import com.example.data.model.EmployeeSession
import com.example.data.model.InsuranceInfo
import com.example.data.model.NotificationItem
import com.example.data.model.PayslipItem
import com.example.data.model.PostMedia
import com.example.data.model.ReimbursementBill
import com.example.data.model.SquadPost
import com.example.data.model.SquadSnapshot
import com.example.data.model.WorkspaceSnapshot
import com.example.data.remote.HrmsJsonParser
import com.example.data.repository.HrmsRepository
import com.example.util.AnnouncementDismissalStore
import com.example.util.ClearedNotificationEntry
import com.example.util.ConnectivityObserver
import com.example.util.DataUriHelper
import com.example.util.EphemeralStoryRecord
import com.example.util.EphemeralStoryStore
import com.example.util.FileTransferManager
import com.example.util.NotificationHistoryStore
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong

sealed class AuthState {
    data object Checking : AuthState()
    data class Unauthenticated(val message: String? = null) : AuthState()
    data class Authenticated(val session: EmployeeSession) : AuthState()
}

data class PostDraftState(
    val text: String = "",
    val uploadedMedia: List<PostMedia> = emptyList(),
    val isStory: Boolean = false,
    val pollOptions: List<String> = emptyList()
)

data class ShreyasUiState(
    val authState: AuthState = AuthState.Checking,
    val isLoggingIn: Boolean = false,
    val loginError: String? = null,
    val isRateLimitedLogin: Boolean = false,

    val workspace: WorkspaceSnapshot? = null,
    val isWorkspaceLoading: Boolean = false,
    val workspaceError: String? = null,

    val squad: SquadSnapshot = SquadSnapshot(),
    val isSquadLoading: Boolean = false,
    val squadError: String? = null,

    val isUploadingPhoto: Boolean = false,
    val isSubmittingAction: Boolean = false,
    val isWorkingFile: Boolean = false,
    val isUploadingMedia: Boolean = false,

    val postDraft: PostDraftState = PostDraftState(),
    val dismissedPopupIdsInSession: Set<String> = emptySet(),
    val dismissedUpdateDialog: Boolean = false,
    val forceShowUpdateDialog: Boolean = false,
    val isOnline: Boolean = true,
    val focusedTargetId: String? = null,
    val clearedNotifications: List<ClearedNotificationEntry> = emptyList(),
    val ephemeralStories: List<EphemeralStoryRecord> = emptyList(),
    val engagement: JSONObject? = null,
    val engagementError: String? = null
) {
    val session: EmployeeSession?
        get() = (authState as? AuthState.Authenticated)?.session

    val activeEmployee: EmployeeProfile?
        get() = workspace?.employee

    val currentEmployeeId: String
        get() = workspace?.employee?.id?.ifBlank { null } ?: session?.employeeId.orEmpty()

    /**
     * Strictly resolves the photograph belonging to the currently authenticated employee only.
     * Verifies employee ID consistency and falls back only to the authenticated employee's own
     * directory entry if workspace.employee.dpDataUrl is blank. Never returns another employee's photo.
     */
    val authenticatedEmployeePhoto: String?
        get() {
            val empId = currentEmployeeId
            val wsEmp = workspace?.employee
            val wsVerified = wsEmp != null && (empId.isBlank() || wsEmp.id == empId)
            val fromWorkspace = if (wsVerified) wsEmp?.dpDataUrl?.takeIf { it.isNotBlank() } else null
            if (fromWorkspace != null) return fromWorkspace
            if (empId.isNotBlank()) {
                return peopleById[empId]?.photo?.takeIf { it.isNotBlank() }
            }
            return null
        }

    val allNotifications: List<NotificationItem>
        get() = (squad.notifications + HrmsJsonParser.parseNotifications(engagement?.optJSONArray("notifications")).map { it.copy(engagement = true) }).sortedByDescending { it.createdAt }
    val clearedNotificationIds: Set<String>
        get() = allNotifications.filter { it.archivedAt.isNotBlank() }.map { it.id }.toSet()
    val activeNotifications: List<NotificationItem>
        get() = allNotifications.filter { it.archivedAt.isBlank() }
    val serverHistory: List<ClearedNotificationEntry>
        get() = allNotifications.filter { it.archivedAt.isNotBlank() && !it.historyHidden }.map {
            ClearedNotificationEntry(it, EphemeralStoryStore.parseServerCreatedMillis(it.archivedAt) ?: 0L)
        }.sortedByDescending { it.clearedAtMillis }
    val unreadNotificationsCount: Int
        get() = activeNotifications.count { !it.read }

    val peopleById: Map<String, DirectoryMember>
        get() = squad.people.associateBy { it.id }

    val homeBanners: List<AdminAnnouncement>
        get() = squad.announcements.filter { it.enabled && it.kind.equals("banner", ignoreCase = true) }

    val activeAnnouncements: List<AdminAnnouncement>
        get() = squad.announcements.filter { it.enabled }

    // Employees never infer administrator privileges from directory data.
    val isAdminUser: Boolean get() = squad.settings.employeeFeedPosting
    // Keep historical posts visible; posting is independently controlled by server.
    val adminFeedPosts: List<SquadPost> get() = squad.posts.filterNot { it.isStoryItem }
    val activeStories: List<SquadPost> get() = squad.posts.filter {
        it.isStoryItem && !it.isLocalEphemeral &&
            (it.expiresAtMillis <= 0L || it.expiresAtMillis > System.currentTimeMillis())
    }

    val updateAvailable: Boolean
        get() = squad.settings.url.isNotBlank() &&
            HrmsJsonParser.isServerVersionNewer(BuildConfig.VERSION_NAME, squad.settings.version)

    val showUpdateModal: Boolean
        get() = forceShowUpdateDialog || (updateAvailable && (squad.settings.mandatory || !dismissedUpdateDialog))
}

sealed class UiEvent {
    data class ShowMessage(val message: String, val isError: Boolean = false) : UiEvent()
}

class MainViewModel(
    private val repository: HrmsRepository,
    val fileTransferManager: FileTransferManager,
    val dismissalStore: AnnouncementDismissalStore,
    private val notificationHistoryStore: NotificationHistoryStore,
    val ephemeralStoryStore: EphemeralStoryStore,
    private val connectivityObserver: ConnectivityObserver
) : ViewModel() {

    private val _uiState = MutableStateFlow(ShreyasUiState())
    val uiState: StateFlow<ShreyasUiState> = _uiState.asStateFlow()

    private val _events = MutableSharedFlow<UiEvent>(extraBufferCapacity = 12)
    val events: SharedFlow<UiEvent> = _events.asSharedFlow()

    private val workspaceGen = AtomicLong(0L)
    private val squadGen = AtomicLong(0L)
    private val engagementMutex = kotlinx.coroutines.sync.Mutex()
    private val unauthorizedHandled = AtomicBoolean(false)

    // Idempotent submission IDs preserved across retries for the same pending write
    private var pendingBankRecordId: String? = null
    private var pendingLeaveRecordId: String? = null
    private var pendingGeneralRecordId: String? = null
    private var pendingReimbursementRecordId: String? = null

    private var pollingJob: Job? = null
    private var pollingBackoffMs: Long = 20_000L

    init {
        observeConnectivity()
        restoreSession()
    }

    private fun observeConnectivity() {
        viewModelScope.launch {
            var wasOffline = false
            connectivityObserver.observeOnline().collect { online ->
                _uiState.update { it.copy(isOnline = online) }
                if (!online) {
                    wasOffline = true
                } else if (wasOffline) {
                    wasOffline = false
                    if (_uiState.value.authState is AuthState.Authenticated) {
                        refreshAllAuthenticatedData()
                    }
                }
            }
        }
    }

    fun setFocusedTarget(targetId: String?) {
        _uiState.update { it.copy(focusedTargetId = targetId?.takeIf { id -> id.isNotBlank() }) }
    }

    fun clearFocusedTarget() {
        _uiState.update { it.copy(focusedTargetId = null) }
    }

    fun openAppUpdatesModal() {
        _uiState.update { it.copy(forceShowUpdateDialog = true) }
    }

    fun restoreSession() {
        viewModelScope.launch {
            unauthorizedHandled.set(false)
            _uiState.update { it.copy(authState = AuthState.Checking, loginError = null) }
            when (val res = repository.checkSession()) {
                is ApiResult.Success -> {
                    val history = emptyList<ClearedNotificationEntry>()
                    val stories = emptyList<EphemeralStoryRecord>()
                    _uiState.update {
                        it.copy(
                            authState = AuthState.Authenticated(res.data),
                            clearedNotifications = history,
                            ephemeralStories = stories
                        )
                    }
                    refreshAllAuthenticatedData()
                }
                is ApiResult.Error -> {
                    val notice = if (res.isNetworkError) res.message else null
                    _uiState.update { it.copy(authState = AuthState.Unauthenticated(notice)) }
                }
            }
        }
    }

    fun login(username: String, password: String) {
        if (username.isBlank() || password.isBlank()) {
            _uiState.update { it.copy(loginError = "Enter both your username and password.") }
            return
        }
        viewModelScope.launch {
            unauthorizedHandled.set(false)
            _uiState.update { it.copy(isLoggingIn = true, loginError = null, isRateLimitedLogin = false) }
            when (val res = repository.login(username, password)) {
                is ApiResult.Success -> {
                    val history = emptyList<ClearedNotificationEntry>()
                    val stories = emptyList<EphemeralStoryRecord>()
                    _uiState.update {
                        it.copy(
                            isLoggingIn = false,
                            loginError = null,
                            isRateLimitedLogin = false,
                            authState = AuthState.Authenticated(res.data),
                            clearedNotifications = history,
                            ephemeralStories = stories
                        )
                    }
                    refreshAllAuthenticatedData()
                }
                is ApiResult.Error -> {
                    _uiState.update {
                        it.copy(
                            isLoggingIn = false,
                            loginError = res.message,
                            isRateLimitedLogin = res.isRateLimited
                        )
                    }
                }
            }
        }
    }

    fun clearLoginError() {
        _uiState.update { it.copy(loginError = null) }
    }

    fun signOut() {
        stopForegroundPolling()
        viewModelScope.launch {
            val serverRevoked = repository.logout()
            dismissalStore.clearLaunchState()
            notificationHistoryStore.wipeAll()
            ephemeralStoryStore.wipeAll()
            pendingBankRecordId = null
            pendingLeaveRecordId = null
            pendingGeneralRecordId = null
            pendingReimbursementRecordId = null
            val notice = if (serverRevoked) {
                "Signed out securely. Session removed from this device."
            } else {
                "Local session cleared while offline. Server session will expire automatically."
            }
            _uiState.value = ShreyasUiState(authState = AuthState.Unauthenticated(notice))
        }
    }

    fun startForegroundPolling() {
        if (_uiState.value.authState !is AuthState.Authenticated) return
        if (pollingJob?.isActive == true) return
        pollingBackoffMs = 20_000L
        pollingJob = viewModelScope.launch {
            while (isActive) {
                delay(pollingBackoffMs)
                if (_uiState.value.authState !is AuthState.Authenticated) break
                val wsOk = refreshWorkspaceInternal(silent = true)
                val sqOk = refreshSquadInternal(silent = true)
                refreshEngagementInternal()
                pollingBackoffMs = if (wsOk && sqOk) {
                    20_000L
                } else {
                    (pollingBackoffMs * 2L).coerceAtMost(120_000L)
                }
            }
        }
    }

    fun stopForegroundPolling() {
        pollingJob?.cancel()
        pollingJob = null
    }

    fun refreshAllAuthenticatedData() {
        refreshWorkspace()
        refreshSquad()
        refreshEngagement()
    }

    fun refreshWorkspace() {
        viewModelScope.launch { refreshWorkspaceInternal(silent = false) }
    }

    private suspend fun refreshWorkspaceInternal(silent: Boolean): Boolean {
        val gen = workspaceGen.incrementAndGet()
        if (!silent) _uiState.update { it.copy(isWorkspaceLoading = true, workspaceError = null) }
        return when (val res = repository.fetchWorkspace()) {
            is ApiResult.Success -> {
                val expectedId = _uiState.value.session?.employeeId
                if (!expectedId.isNullOrBlank() && res.data.employee.id != expectedId) {
                    forceSessionExpired("Session identity mismatch detected. Please sign in again.")
                    return false
                }
                if (workspaceGen.get() == gen) {
                    _uiState.update {
                        it.copy(
                            workspace = res.data,
                            isWorkspaceLoading = false,
                            workspaceError = null
                        )
                    }
                }
                true
            }
            is ApiResult.Error -> {
                handleError(res) { msg ->
                    if (!silent || _uiState.value.workspace == null) {
                        _uiState.update { it.copy(isWorkspaceLoading = false, workspaceError = msg) }
                    }
                }
                false
            }
        }
    }

    fun refreshSquad() {
        viewModelScope.launch { refreshSquadInternal(silent = false); refreshEngagementInternal() }
    }

    private suspend fun refreshSquadInternal(silent: Boolean): Boolean {
        val gen = squadGen.incrementAndGet()
        if (!silent) _uiState.update { it.copy(isSquadLoading = true, squadError = null) }
        return when (val res = repository.fetchSquad()) {
            is ApiResult.Success -> {
                if (squadGen.get() == gen) {
                    val activeStories = emptyList<EphemeralStoryRecord>()
                    _uiState.update {
                        it.copy(
                            squad = res.data,
                            ephemeralStories = activeStories,
                            isSquadLoading = false,
                            squadError = null
                        )
                    }
                }
                true
            }
            is ApiResult.Error -> {
                handleError(res) { msg ->
                    if (!silent || _uiState.value.squad.posts.isEmpty()) {
                        _uiState.update { it.copy(isSquadLoading = false, squadError = msg) }
                    }
                }
                false
            }
        }
    }

    fun uploadProfilePhoto(uri: Uri) {
        viewModelScope.launch {
            _uiState.update { it.copy(isUploadingPhoto = true) }
            val gen = workspaceGen.incrementAndGet()
            when (val res = repository.uploadProfilePhoto(uri)) {
                is ApiResult.Success -> {
                    if (workspaceGen.get() == gen) {
                        _uiState.update { it.copy(workspace = res.data, isUploadingPhoto = false, workspaceError = null) }
                    } else {
                        _uiState.update { it.copy(isUploadingPhoto = false) }
                    }
                    _events.tryEmit(UiEvent.ShowMessage("Profile photo updated."))
                    refreshSquad()
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(isUploadingPhoto = false) }
                    handleError(res) { msg -> _events.tryEmit(UiEvent.ShowMessage(msg, isError = true)) }
                }
            }
        }
    }

    fun updateContactDetails(
        phone: String,
        currentAddress: String,
        emergencyContactName: String,
        emergencyPhone: String,
        onSuccess: () -> Unit
    ) {
        val prev = _uiState.value.activeEmployee
        val fields = mapOf(
            "phone" to phone.trim().take(200),
            "currentAddress" to currentAddress.trim().take(2000),
            "emergencyContactName" to emergencyContactName.trim().take(200),
            "emergencyPhone" to emergencyPhone.trim().take(200)
        )
        val expected = if (prev != null) {
            mapOf(
                "phone" to prev.phone,
                "currentAddress" to prev.currentAddress,
                "emergencyContactName" to prev.emergencyContactName,
                "emergencyPhone" to prev.emergencyPhone
            )
        } else emptyMap()

        viewModelScope.launch {
            _uiState.update { it.copy(isSubmittingAction = true) }
            val gen = workspaceGen.incrementAndGet()
            when (val res = repository.updateProfileContact(fields, expected)) {
                is ApiResult.Success -> {
                    if (workspaceGen.get() == gen) {
                        _uiState.update { it.copy(workspace = res.data, isSubmittingAction = false) }
                    } else {
                        _uiState.update { it.copy(isSubmittingAction = false) }
                    }
                    _events.tryEmit(UiEvent.ShowMessage("Contact details updated."))
                    onSuccess()
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(isSubmittingAction = false) }
                    if (res.isConflict) refreshWorkspace()
                    handleError(res) { msg -> _events.tryEmit(UiEvent.ShowMessage(msg, isError = true)) }
                }
            }
        }
    }

    fun submitBankUpdate(
        accountHolderName: String,
        accountNumber: String,
        ifscCode: String,
        bankBranch: String,
        upiId: String,
        message: String,
        onSuccess: () -> Unit
    ) {
        val recordId = pendingBankRecordId ?: "req-bank-${UUID.randomUUID()}".also { pendingBankRecordId = it }
        val details = BankDetailsSnapshot(accountHolderName, accountNumber, ifscCode, bankBranch, upiId)
        viewModelScope.launch {
            _uiState.update { it.copy(isSubmittingAction = true) }
            val gen = workspaceGen.incrementAndGet()
            when (val res = repository.submitBankUpdateRequest(recordId, message, details)) {
                is ApiResult.Success -> {
                    pendingBankRecordId = null
                    if (workspaceGen.get() == gen) {
                        _uiState.update { it.copy(workspace = res.data, isSubmittingAction = false) }
                    } else {
                        _uiState.update { it.copy(isSubmittingAction = false) }
                    }
                    _events.tryEmit(UiEvent.ShowMessage("Bank update request submitted for Accounts approval."))
                    onSuccess()
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(isSubmittingAction = false) }
                    if (!res.isNetworkError) pendingBankRecordId = null
                    handleError(res) { msg -> _events.tryEmit(UiEvent.ShowMessage(msg, isError = true)) }
                }
            }
        }
    }

    fun submitLeaveRequest(
        leaveType: String,
        fromDate: String,
        toDate: String,
        message: String,
        onSuccess: () -> Unit
    ) {
        val recordId = pendingLeaveRecordId ?: "req-leave-${UUID.randomUUID()}".also { pendingLeaveRecordId = it }
        viewModelScope.launch {
            _uiState.update { it.copy(isSubmittingAction = true) }
            val gen = workspaceGen.incrementAndGet()
            when (val res = repository.submitLeaveRequest(recordId, leaveType, fromDate, toDate, message)) {
                is ApiResult.Success -> {
                    pendingLeaveRecordId = null
                    if (workspaceGen.get() == gen) {
                        _uiState.update { it.copy(workspace = res.data, isSubmittingAction = false) }
                    } else {
                        _uiState.update { it.copy(isSubmittingAction = false) }
                    }
                    _events.tryEmit(UiEvent.ShowMessage("Leave request submitted to HR."))
                    onSuccess()
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(isSubmittingAction = false) }
                    if (!res.isNetworkError) pendingLeaveRecordId = null
                    handleError(res) { msg -> _events.tryEmit(UiEvent.ShowMessage(msg, isError = true)) }
                }
            }
        }
    }

    fun submitGeneralHrRequest(
        targetTeam: String,
        subject: String,
        message: String,
        onSuccess: () -> Unit
    ) {
        val recordId = pendingGeneralRecordId ?: "req-gen-${UUID.randomUUID()}".also { pendingGeneralRecordId = it }
        viewModelScope.launch {
            _uiState.update { it.copy(isSubmittingAction = true) }
            val gen = workspaceGen.incrementAndGet()
            when (val res = repository.submitGeneralHrRequest(recordId, targetTeam, subject, message)) {
                is ApiResult.Success -> {
                    pendingGeneralRecordId = null
                    if (workspaceGen.get() == gen) {
                        _uiState.update { it.copy(workspace = res.data, isSubmittingAction = false) }
                    } else {
                        _uiState.update { it.copy(isSubmittingAction = false) }
                    }
                    _events.tryEmit(UiEvent.ShowMessage("Request submitted to $targetTeam."))
                    onSuccess()
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(isSubmittingAction = false) }
                    if (!res.isNetworkError) pendingGeneralRecordId = null
                    handleError(res) { msg -> _events.tryEmit(UiEvent.ShowMessage(msg, isError = true)) }
                }
            }
        }
    }

    fun submitReimbursement(
        type: String,
        amountRupees: Double,
        eventName: String,
        expenseDateTimeIso: String,
        approvedBy: String,
        description: String,
        billUris: List<Uri>,
        onSuccess: () -> Unit
    ) {
        val recordId = pendingReimbursementRecordId ?: "reimb-${UUID.randomUUID()}".also { pendingReimbursementRecordId = it }
        viewModelScope.launch {
            _uiState.update { it.copy(isSubmittingAction = true) }
            val encodedBills = mutableListOf<ReimbursementBill>()
            for (uri in billUris.take(4)) {
                val billRes = fileTransferManager.encodeReimbursementBill(uri)
                val bill = billRes.getOrElse { err ->
                    _uiState.update { it.copy(isSubmittingAction = false) }
                    _events.tryEmit(UiEvent.ShowMessage(err.message ?: "Unable to encode attachment.", isError = true))
                    return@launch
                }
                encodedBills.add(bill)
            }

            val gen = workspaceGen.incrementAndGet()
            when (val res = repository.submitReimbursement(
                recordId, type, amountRupees, eventName, expenseDateTimeIso, approvedBy, description, encodedBills
            )) {
                is ApiResult.Success -> {
                    pendingReimbursementRecordId = null
                    if (workspaceGen.get() == gen) {
                        _uiState.update { it.copy(workspace = res.data, isSubmittingAction = false) }
                    } else {
                        _uiState.update { it.copy(isSubmittingAction = false) }
                    }
                    _events.tryEmit(UiEvent.ShowMessage("Reimbursement claim submitted."))
                    onSuccess()
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(isSubmittingAction = false) }
                    if (!res.isNetworkError) pendingReimbursementRecordId = null
                    handleError(res) { msg -> _events.tryEmit(UiEvent.ShowMessage(msg, isError = true)) }
                }
            }
        }
    }

    fun deletePendingReimbursement(claimId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isSubmittingAction = true) }
            val gen = workspaceGen.incrementAndGet()
            when (val res = repository.deletePendingReimbursement(claimId)) {
                is ApiResult.Success -> {
                    if (workspaceGen.get() == gen) {
                        _uiState.update { it.copy(workspace = res.data, isSubmittingAction = false) }
                    } else {
                        _uiState.update { it.copy(isSubmittingAction = false) }
                    }
                    _events.tryEmit(UiEvent.ShowMessage("Pending claim removed."))
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(isSubmittingAction = false) }
                    handleError(res) { msg -> _events.tryEmit(UiEvent.ShowMessage(msg, isError = true)) }
                }
            }
        }
    }

    // --- Squad Feed, Social & Notification Mutations ---

    fun uploadRawMediaForDraft(uris: List<Uri>) {
        if (uris.isEmpty()) return
        viewModelScope.launch {
            _uiState.update { it.copy(isUploadingMedia = true) }
            val currentMedia = _uiState.value.postDraft.uploadedMedia.toMutableList()
            for (uri in uris) {
                if (currentMedia.size >= 6) break
                when (val res = repository.uploadRawSquadMedia(uri)) {
                    is ApiResult.Success -> currentMedia.add(res.data)
                    is ApiResult.Error -> {
                        handleError(res) { msg -> _events.tryEmit(UiEvent.ShowMessage(msg, isError = true)) }
                        break
                    }
                }
            }
            _uiState.update {
                it.copy(
                    isUploadingMedia = false,
                    postDraft = it.postDraft.copy(uploadedMedia = currentMedia)
                )
            }
        }
    }

    fun removeDraftMedia(mediaId: String) {
        _uiState.update { state ->
            state.copy(postDraft = state.postDraft.copy(
                uploadedMedia = state.postDraft.uploadedMedia.filterNot { it.id == mediaId }
            ))
        }
    }

    fun updateDraftText(text: String) {
        _uiState.update { it.copy(postDraft = it.postDraft.copy(text = text)) }
    }

    fun createSquadPost(
        text: String,
        pollOptions: List<String>,
        taggedEmployeeIds: List<String>,
        story: Boolean,
        onSuccess: () -> Unit
    ) {
        if (!_uiState.value.isAdminUser) {
            _events.tryEmit(UiEvent.ShowMessage("Only Admin and Super Admin can post to the Feed."))
            return
        }
        val mediaIds = _uiState.value.postDraft.uploadedMedia.map { it.id }
        viewModelScope.launch {
            _uiState.update { it.copy(isSubmittingAction = true) }
            val gen = squadGen.incrementAndGet()
            when (val res = repository.createSquadPost(
                text = text,
                mediaIds = mediaIds,
                tags = taggedEmployeeIds.take(20),
                options = if (story) emptyList() else pollOptions,
                story = story
            )) {
                is ApiResult.Success -> {
                    if (squadGen.get() == gen) {
                        _uiState.update {
                            it.copy(
                                squad = res.data,
                                isSubmittingAction = false,
                                postDraft = PostDraftState()
                            )
                        }
                    } else {
                        _uiState.update { it.copy(isSubmittingAction = false, postDraft = PostDraftState()) }
                    }
                    _events.tryEmit(UiEvent.ShowMessage(if (story) "12h Story published." else "Post published to Squad Feed."))
                    onSuccess()
                }
                is ApiResult.Error -> {
                    // Preserve postDraft & uploadedMedia IDs for manual retry per PR #17 section 7.3
                    _uiState.update { it.copy(isSubmittingAction = false, postDraft = it.postDraft.copy(text = text)) }
                    handleError(res) { msg -> _events.tryEmit(UiEvent.ShowMessage(msg, isError = true)) }
                }
            }
        }
    }

    fun toggleFollow(employeeId: String) = runSquadMutation("follow") { repository.toggleFollow(employeeId) }

    fun updateSocialProfile(bio: String?, coverUri: Uri?, clearCover: Boolean = false, onSuccess: () -> Unit = {}) {
        viewModelScope.launch {
            _uiState.update { it.copy(isSubmittingAction = true) }
            val gen = squadGen.incrementAndGet()
            when (val res = repository.updateSocialProfile(bio, coverUri, clearCover)) {
                is ApiResult.Success -> {
                    if (squadGen.get() == gen) {
                        _uiState.update { it.copy(squad = res.data, isSubmittingAction = false) }
                    } else {
                        _uiState.update { it.copy(isSubmittingAction = false) }
                    }
                    _events.tryEmit(UiEvent.ShowMessage("Social profile updated."))
                    onSuccess()
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(isSubmittingAction = false) }
                    handleError(res) { msg -> _events.tryEmit(UiEvent.ShowMessage(msg, isError = true)) }
                }
            }
        }
    }

    fun toggleLike(postId: String) = runSquadMutation { repository.toggleLike(postId) }

    fun postEphemeralStory(caption: String, mediaUri: Uri?, onSuccess: () -> Unit) {
        if (caption.isBlank() && mediaUri == null) return
        if (!_uiState.value.squad.settings.posting || _uiState.value.isSubmittingAction) return
        val employeeId = _uiState.value.currentEmployeeId
        viewModelScope.launch {
            _uiState.update { it.copy(isSubmittingAction = true) }
            try {
                val media = if (mediaUri == null) emptyList() else when(val upload = repository.uploadRawSquadMedia(mediaUri)) {
                    is ApiResult.Success -> listOf(upload.data.id)
                    is ApiResult.Error -> { handleError(upload) { _events.tryEmit(UiEvent.ShowMessage(it,true)) }; return@launch }
                }
                if (_uiState.value.currentEmployeeId != employeeId) return@launch
                val gen = squadGen.incrementAndGet()
                when(val result = repository.createSquadPost(caption, media, story = true)) {
                    is ApiResult.Success -> {
                        if (_uiState.value.currentEmployeeId != employeeId) return@launch
                        if (squadGen.get() == gen) _uiState.update { it.copy(squad = result.data) } else refreshSquad()
                        _events.tryEmit(UiEvent.ShowMessage("12-hour Story published."))
                        onSuccess()
                    }
                    is ApiResult.Error -> handleError(result) { _events.tryEmit(UiEvent.ShowMessage(it,true)) }
                }
            } finally { _uiState.update { it.copy(isSubmittingAction = false) } }
        }
    }

    fun deleteEphemeralStory(storyId: String) = deleteOwnPost(storyId)
    fun purgeExpiredStories() { refreshSquad() }

    fun reactToPost(postId: String, emoji: String) = runSquadMutation { repository.reactToPost(postId, emoji) }
    fun votePoll(postId: String, optionText: String) = runSquadMutation { repository.votePoll(postId, optionText) }
    fun toggleSave(postId: String) = runSquadMutation(successMsg = null) { repository.toggleSave(postId) }
    fun reportPost(postId: String) = runSquadMutation(successMsg = "Post reported for moderation.") { repository.reportPost(postId) }
    fun repostPost(postId: String, caption: String = "") {
        if (!_uiState.value.isAdminUser) {
            _events.tryEmit(UiEvent.ShowMessage("Only Admin and Super Admin can repost to the Feed."))
            return
        }
        runSquadMutation(successMsg = "Reposted to Squad Feed.") { repository.repostPost(postId, caption) }
    }

    fun addComment(postId: String, text: String, replyTo: String? = null, onSuccess: () -> Unit = {}) {
        if (text.isBlank()) return
        viewModelScope.launch {
            _uiState.update { it.copy(isSubmittingAction = true) }
            val gen = squadGen.incrementAndGet()
            when (val res = repository.addComment(postId, text, replyTo)) {
                is ApiResult.Success -> {
                    if (squadGen.get() == gen) {
                        _uiState.update { it.copy(squad = res.data, isSubmittingAction = false) }
                    } else {
                        _uiState.update { it.copy(isSubmittingAction = false) }
                    }
                    onSuccess()
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(isSubmittingAction = false) }
                    handleError(res) { msg -> _events.tryEmit(UiEvent.ShowMessage(msg, isError = true)) }
                }
            }
        }
    }

    fun editOwnPost(postId: String, newText: String, onSuccess: () -> Unit = {}) {
        if (newText.isBlank()) return
        viewModelScope.launch {
            _uiState.update { it.copy(isSubmittingAction = true) }
            val gen = squadGen.incrementAndGet()
            when (val res = repository.editOwnPost(postId, newText)) {
                is ApiResult.Success -> {
                    if (squadGen.get() == gen) {
                        _uiState.update { it.copy(squad = res.data, isSubmittingAction = false) }
                    } else {
                        _uiState.update { it.copy(isSubmittingAction = false) }
                    }
                    _events.tryEmit(UiEvent.ShowMessage("Post updated."))
                    onSuccess()
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(isSubmittingAction = false) }
                    handleError(res) { msg -> _events.tryEmit(UiEvent.ShowMessage(msg, isError = true)) }
                }
            }
        }
    }

    fun deleteOwnPost(postId: String) = runSquadMutation(successMsg = "Post removed.") { repository.deleteOwnPost(postId) }

    fun refreshEngagement() { viewModelScope.launch { refreshEngagementInternal() } }

    private suspend fun refreshEngagementInternal() {
        val employee = _uiState.value.session?.employeeId ?: return
        engagementMutex.lock()
        try {
            if (_uiState.value.session?.employeeId != employee) return
            when(val r = repository.fetchEngagement()) {
                is ApiResult.Success -> if (_uiState.value.session?.employeeId == employee) _uiState.update { it.copy(engagement = r.data, engagementError = null) }
                is ApiResult.Error -> handleError(r) { msg -> _uiState.update { it.copy(engagementError = msg) } }
            }
        } finally { engagementMutex.unlock() }
    }

    fun engagementAction(payload: JSONObject, success: (JSONObject) -> Unit = {}) {
        val employee = _uiState.value.session?.employeeId ?: return
        viewModelScope.launch {
            engagementMutex.lock()
            try {
                if (_uiState.value.session?.employeeId != employee) return@launch
                _uiState.update { it.copy(isSubmittingAction = true) }
                when(val r = repository.mutateEngagement(payload)) {
                    is ApiResult.Success -> if (_uiState.value.session?.employeeId == employee) {
                        _uiState.update { it.copy(engagement = r.data, engagementError = null) }
                        success(r.data)
                    }
                    is ApiResult.Error -> handleError(r) { _events.tryEmit(UiEvent.ShowMessage(it,true)) }
                }
            } finally { _uiState.update { it.copy(isSubmittingAction = false) }; engagementMutex.unlock() }
        }
    }

    private suspend fun notificationMutation(id: String, action: String): Boolean {
        val n = _uiState.value.allNotifications.firstOrNull { it.id == id } ?: return false
        val employee = _uiState.value.session?.employeeId ?: return false
        if (n.engagement) {
            engagementMutex.lock()
            try {
                if (_uiState.value.session?.employeeId != employee) return false
                return when(val r = repository.mutateEngagement(JSONObject().put("action",action).put("id",id))) {
                    is ApiResult.Success -> { if (_uiState.value.session?.employeeId == employee) _uiState.update { it.copy(engagement = r.data) }; true }
                    is ApiResult.Error -> { handleError(r) { _events.tryEmit(UiEvent.ShowMessage(it,true)) }; false }
                }
            } finally { engagementMutex.unlock() }
        }
        val gen = squadGen.incrementAndGet()
        return when(val r = repository.notificationAction(id,action)) {
            is ApiResult.Success -> { if (_uiState.value.session?.employeeId == employee && squadGen.get()==gen) _uiState.update { it.copy(squad = r.data) }; true }
            is ApiResult.Error -> { handleError(r) { _events.tryEmit(UiEvent.ShowMessage(it,true)) }; false }
        }
    }

    fun markNotificationRead(notificationId: String) { viewModelScope.launch { notificationMutation(notificationId,"notification-read") } }
    fun clearNotificationToHistory(notification: NotificationItem) { viewModelScope.launch { notificationMutation(notification.id,"notification-archive") } }
    fun restoreNotificationFromHistory(notificationId: String) { viewModelScope.launch { notificationMutation(notificationId,"notification-restore") } }
    fun clearNotificationHistory() { viewModelScope.launch {
        for (n in _uiState.value.serverHistory) if (!notificationMutation(n.notification.id,"notification-hide-history")) break
    } }
    fun markAllVisibleNotificationsReadSequential() { viewModelScope.launch {
        for (n in _uiState.value.activeNotifications.filterNot { it.read }) if (!notificationMutation(n.id,"notification-read")) break
    } }

    fun nextVisiblePopup(): AdminAnnouncement? {
        val empId = _uiState.value.currentEmployeeId
        if (empId.isBlank()) return null
        return _uiState.value.squad.announcements.firstOrNull { ann ->
            ann.id !in _uiState.value.dismissedPopupIdsInSession &&
                dismissalStore.shouldShowPopup(empId, ann)
        }
    }

    fun dismissPopup(announcement: AdminAnnouncement) {
        val empId = _uiState.value.currentEmployeeId
        if (empId.isNotBlank()) {
            dismissalStore.markDismissed(empId, announcement)
        }
        _uiState.update { it.copy(dismissedPopupIdsInSession = it.dismissedPopupIdsInSession + announcement.id) }
    }

    fun dismissOptionalUpdateDialog() {
        _uiState.update { it.copy(dismissedUpdateDialog = true, forceShowUpdateDialog = false) }
    }

    // --- Local Official PDF & Validated Base64 File Actions ---

    fun exportPayslipPdf(
        activityContext: Context,
        payslip: PayslipItem,
        mode: PayslipActionMode
    ) {
        val ws = _uiState.value.workspace ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(isWorkingFile = true) }
            val result = fileTransferManager.generateLocalPayslipPdf(ws.employee, payslip, ws.matchingEntity)
            _uiState.update { it.copy(isWorkingFile = false) }
            result.onSuccess { file ->
                val ok = when (mode) {
                    PayslipActionMode.OPEN -> fileTransferManager.openFile(file)
                    PayslipActionMode.SHARE -> fileTransferManager.shareFile(file)
                    PayslipActionMode.PRINT -> fileTransferManager.printPdfFile(activityContext, file)
                }
                if (!ok) _events.tryEmit(UiEvent.ShowMessage("No compatible PDF/print handler available.", isError = true))
            }.onFailure { err ->
                _events.tryEmit(UiEvent.ShowMessage(err.message ?: "Unable to render payslip PDF.", isError = true))
            }
        }
    }

    fun exportInsuranceCard(insurance: InsuranceInfo, share: Boolean) {
        if (insurance.cardDataUrl.isBlank()) {
            _events.tryEmit(UiEvent.ShowMessage("Insurance card is not uploaded yet.", isError = true))
            return
        }
        exportBase64DataUri(
            dataUri = insurance.cardDataUrl,
            fileName = insurance.cardFileName.ifBlank { "Insurance_eCard" },
            allowedMimes = DataUriHelper.ALLOWED_INSURANCE_MIMES,
            share = share
        )
    }

    fun exportDocument(document: DocumentItem, share: Boolean) {
        if (document.fileDataUrl.isBlank()) {
            _events.tryEmit(UiEvent.ShowMessage("This document has metadata only; no file is attached.", isError = true))
            return
        }
        exportBase64DataUri(
            dataUri = document.fileDataUrl,
            fileName = document.fileName.ifBlank { document.name },
            allowedMimes = DataUriHelper.ALLOWED_DOC_DOWNLOAD_MIMES,
            share = share
        )
    }

    fun exportReimbursementBill(bill: ReimbursementBill, share: Boolean) {
        if (bill.dataUrl.isBlank()) {
            _events.tryEmit(UiEvent.ShowMessage("Receipt data is unavailable.", isError = true))
            return
        }
        exportBase64DataUri(
            dataUri = bill.dataUrl,
            fileName = bill.fileName.ifBlank { "Receipt_${bill.id}" },
            allowedMimes = DataUriHelper.ALLOWED_REIMBURSEMENT_MIMES,
            share = share
        )
    }

    fun openEngagementFile(file: JSONObject) {
        exportBase64DataUri(file.optString("dataUrl"),file.optString("name","Evidence"),DataUriHelper.ALLOWED_DOC_DOWNLOAD_MIMES,false)
    }

    private fun exportBase64DataUri(
        dataUri: String,
        fileName: String,
        allowedMimes: Set<String>,
        share: Boolean
    ) {
        viewModelScope.launch {
            _uiState.update { it.copy(isWorkingFile = true) }
            val result = fileTransferManager.saveDecodedDataUriToPrivateFile(dataUri, fileName, allowedMimes)
            _uiState.update { it.copy(isWorkingFile = false) }
            result.onSuccess { file ->
                val ok = if (share) fileTransferManager.shareFile(file) else fileTransferManager.openFile(file)
                if (!ok) _events.tryEmit(UiEvent.ShowMessage("Saved locally, but no compatible app found to open or share."))
            }.onFailure { err ->
                _events.tryEmit(UiEvent.ShowMessage(err.message ?: "Unable to open file.", isError = true))
            }
        }
    }

    private fun runSquadMutation(
        successMsg: String? = null,
        block: suspend () -> ApiResult<SquadSnapshot>
    ) {
        viewModelScope.launch {
            val gen = squadGen.incrementAndGet()
            when (val res = block()) {
                is ApiResult.Success -> {
                    if (squadGen.get() == gen) {
                        _uiState.update { it.copy(squad = res.data) }
                    }
                    if (!successMsg.isNullOrBlank()) {
                        _events.tryEmit(UiEvent.ShowMessage(successMsg))
                    }
                }
                is ApiResult.Error -> {
                    handleError(res) { msg -> _events.tryEmit(UiEvent.ShowMessage(msg, isError = true)) }
                }
            }
        }
    }

    private fun handleError(error: ApiResult.Error, onNonAuthError: (String) -> Unit) {
        if (error.isUnauthorized) {
            forceSessionExpired()
        } else {
            onNonAuthError(error.message)
        }
    }

    private fun forceSessionExpired(message: String = "Your session has expired. Please sign in again.") {
        if (!unauthorizedHandled.compareAndSet(false, true)) return
        stopForegroundPolling()
        notificationHistoryStore.wipeAll()
        ephemeralStoryStore.wipeAll()
        fileTransferManager.clearAllCachedFiles()
        _uiState.value = ShreyasUiState(authState = AuthState.Unauthenticated(message))
    }

    override fun onCleared() {
        stopForegroundPolling()
        super.onCleared()
    }

    companion object {
        fun provideFactory(
            repository: HrmsRepository,
            fileTransferManager: FileTransferManager,
            dismissalStore: AnnouncementDismissalStore,
            notificationHistoryStore: NotificationHistoryStore,
            ephemeralStoryStore: EphemeralStoryStore,
            connectivityObserver: ConnectivityObserver
        ): ViewModelProvider.Factory = object : ViewModelProvider.Factory {
            @Suppress("UNCHECKED_CAST")
            override fun <T : ViewModel> create(modelClass: Class<T>): T {
                return MainViewModel(
                    repository,
                    fileTransferManager,
                    dismissalStore,
                    notificationHistoryStore,
                    ephemeralStoryStore,
                    connectivityObserver
                ) as T
            }
        }
    }
}

enum class PayslipActionMode { OPEN, SHARE, PRINT }
