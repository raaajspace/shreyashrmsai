package com.example.ui

import android.Manifest
import android.content.pm.PackageManager
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.Crossfade
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.outlined.DynamicFeed
import androidx.compose.material.icons.outlined.Groups
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.rounded.AccountBalance
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.Devices
import androidx.compose.material.icons.rounded.DynamicFeed
import androidx.compose.material.icons.rounded.EventAvailable
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.HealthAndSafety
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.SupportAgent
import androidx.compose.material.icons.rounded.SystemUpdate
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.example.BuildConfig
import com.example.R
import com.example.ui.components.MemberAvatar
import com.example.ui.components.PhotoSourceBottomSheet
import com.example.ui.components.SquadBrandLogo
import com.example.ui.navigation.Routes
import com.example.ui.screens.AdminAnnouncementDialog
import com.example.ui.screens.AppUpdateDialog
import com.example.ui.screens.AssetsScreen
import com.example.ui.screens.BankDetailsScreen
import com.example.ui.screens.DirectoryScreen
import com.example.ui.screens.DocumentsScreen
import com.example.ui.screens.FeedScreen
import com.example.ui.screens.HomeScreen
import com.example.ui.screens.HrRequestsScreen
import com.example.ui.screens.InsuranceScreen
import com.example.ui.screens.LeaveRequestsScreen
import com.example.ui.screens.LoginScreen
import com.example.ui.screens.NotificationsScreen
import com.example.ui.screens.PayslipsScreen
import com.example.ui.screens.ProfileScreen
import com.example.ui.screens.ReimbursementsScreen
import com.example.ui.screens.SocialProfileScreen
import com.example.ui.screens.StoriesScreen
import com.example.ui.screens.EngagementScreen
import com.example.ui.screens.mapServerRoute
import com.example.ui.state.AuthState
import com.example.ui.state.MainViewModel
import com.example.ui.state.ShreyasUiState
import com.example.ui.state.UiEvent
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
import com.example.util.LocalReducedMotion
import kotlinx.coroutines.launch

private data class NavTab(
    val route: String,
    val labelRes: Int,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector
)

private val PrimaryTabs = listOf(
    NavTab(Routes.HOME, R.string.nav_home, Icons.Rounded.Home, Icons.Outlined.Home),
    NavTab(Routes.DIRECTORY, R.string.nav_directory, Icons.Rounded.Groups, Icons.Outlined.Groups),
    NavTab(Routes.FEED, R.string.nav_feed, Icons.Rounded.DynamicFeed, Icons.Outlined.DynamicFeed),
    NavTab(Routes.PROFILE, R.string.nav_profile, Icons.Rounded.Person, Icons.Outlined.Person)
)

@Composable
fun ShreyasSquadRoot(viewModel: MainViewModel) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val snackbarHostState = remember { SnackbarHostState() }
    val lifecycleOwner = LocalLifecycleOwner.current

    // Lifecycle-aware foreground polling (20s interval with backoff, paused in background)
    DisposableEffect(lifecycleOwner, uiState.authState) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_RESUME -> {
                    if (uiState.authState is AuthState.Authenticated) {
                        viewModel.startForegroundPolling()
                    }
                }
                Lifecycle.Event.ON_PAUSE -> viewModel.stopForegroundPolling()
                else -> Unit
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        if (uiState.authState is AuthState.Authenticated &&
            lifecycleOwner.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)
        ) {
            viewModel.startForegroundPolling()
        }
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            viewModel.stopForegroundPolling()
        }
    }

    LaunchedEffect(Unit) {
        viewModel.events.collect { event ->
            when (event) {
                is UiEvent.ShowMessage -> snackbarHostState.showSnackbar(event.message)
            }
        }
    }

    Crossfade(targetState = uiState.authState, label = "authRoot") { auth ->
        when (auth) {
            is AuthState.Checking -> SessionSplashView()
            is AuthState.Unauthenticated -> {
                LoginScreen(
                    isLoggingIn = uiState.isLoggingIn,
                    errorMessage = uiState.loginError,
                    sessionNotice = auth.message,
                    onLogin = viewModel::login,
                    onClearError = viewModel::clearLoginError
                )
            }
            is AuthState.Authenticated -> {
                AuthenticatedAppShell(
                    uiState = uiState,
                    viewModel = viewModel,
                    snackbarHostState = snackbarHostState
                )
            }
        }
    }
}

@Composable
private fun SessionSplashView() {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(SquadCharcoal),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(24.dp)
        ) {
            SquadBrandLogo()
            CircularProgressIndicator(
                color = SquadGold,
                strokeWidth = 2.5.dp,
                modifier = Modifier.size(28.dp)
            )
        }
    }
}

@Composable
private fun AuthenticatedAppShell(
    uiState: ShreyasUiState,
    viewModel: MainViewModel,
    snackbarHostState: SnackbarHostState
) {
    val navController = rememberNavController()
    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val context = LocalContext.current

    var showPhotoSheet by remember { mutableStateOf(false) }
    var showSignOutDialog by remember { mutableStateOf(false) }
    var pendingCameraUri by remember { mutableStateOf<Uri?>(null) }

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            viewModel.uploadProfilePhoto(uri)
        }
    }

    val takePictureLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.TakePicture()
    ) { success ->
        val captured = pendingCameraUri
        if (success && captured != null) {
            viewModel.uploadProfilePhoto(captured)
        }
        pendingCameraUri = null
    }

    val cameraPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            val uri = viewModel.fileTransferManager.createCameraCaptureUri()
            pendingCameraUri = uri
            takePictureLauncher.launch(uri)
        } else {
            scope.launch {
                snackbarHostState.showSnackbar("Camera permission denied. You can still pick a photo from your library.")
            }
        }
    }

    fun launchCameraFlow() {
        val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
            PackageManager.PERMISSION_GRANTED
        if (granted) {
            val uri = viewModel.fileTransferManager.createCameraCaptureUri()
            pendingCameraUri = uri
            takePictureLauncher.launch(uri)
        } else {
            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    fun openExternalHttpsLink(url: String) {
        if (!viewModel.fileTransferManager.openExternalHttpsLink(url)) {
            scope.launch { snackbarHostState.showSnackbar("Link is invalid or no browser is available.") }
        }
    }

    BackHandler(enabled = drawerState.isOpen) {
        scope.launch { drawerState.close() }
    }

    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = navBackStackEntry?.destination?.route ?: Routes.HOME
    val isTopLevelTab = currentRoute in Routes.bottomTabs

    fun navigateToTab(route: String) {
        navController.navigate(route) {
            popUpTo(Routes.HOME) {
                saveState = true
            }
            launchSingleTop = true
            restoreState = true
        }
    }

    fun navigateSubRoute(route: String) {
        if (route in Routes.bottomTabs) {
            navigateToTab(route)
        } else {
            navController.navigate(route) {
                launchSingleTop = true
            }
        }
    }

    fun navigateFromNotification(serverRoute: String, targetId: String) {
        val mapped = mapServerRoute(serverRoute)
        val cleanTarget = targetId.trim()
        if (mapped == Routes.FEED && uiState.activeStories.any { it.id == cleanTarget }) {
            viewModel.clearFocusedTarget()
            navigateSubRoute(Routes.stories(cleanTarget))
        } else if (mapped == Routes.DIRECTORY && cleanTarget.isNotBlank() && uiState.peopleById.containsKey(cleanTarget)) {
            viewModel.clearFocusedTarget()
            navigateSubRoute(Routes.socialProfile(cleanTarget))
        } else {
            viewModel.setFocusedTarget(cleanTarget)
            navigateSubRoute(mapped)
        }
    }

    ModalNavigationDrawer(
        drawerState = drawerState,
        gesturesEnabled = isTopLevelTab || drawerState.isOpen,
        drawerContent = {
            SquadNavigationDrawerContent(
                uiState = uiState,
                currentRoute = currentRoute,
                onNavigate = { route ->
                    scope.launch { drawerState.close() }
                    viewModel.clearFocusedTarget()
                    navigateSubRoute(route)
                },
                onAppUpdatesClick = {
                    scope.launch { drawerState.close() }
                    viewModel.openAppUpdatesModal()
                },
                onSignOutClick = {
                    scope.launch { drawerState.close() }
                    showSignOutDialog = true
                }
            )
        }
    ) {
        BoxWithConstraints(
            modifier = Modifier
                .fillMaxSize()
                .background(SquadCharcoal)
        ) {
            val useNavigationRail = maxWidth >= 600.dp

            Scaffold(
                containerColor = SquadCharcoal,
                contentWindowInsets = WindowInsets(0, 0, 0, 0),
                snackbarHost = {
                    SnackbarHost(
                        hostState = snackbarHostState,
                        modifier = Modifier
                            .navigationBarsPadding()
                            .padding(bottom = if (!useNavigationRail && isTopLevelTab) 84.dp else 8.dp)
                    ) { data ->
                        Snackbar(
                            snackbarData = data,
                            containerColor = SquadSurfaceElevated,
                            contentColor = SquadWhite,
                            actionColor = SquadGold,
                            shape = RoundedCornerShape(14.dp)
                        )
                    }
                }
            ) { innerPadding ->
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(innerPadding)
                ) {
                    Row(modifier = Modifier.fillMaxSize()) {
                        if (useNavigationRail && isTopLevelTab) {
                            NavigationRail(
                                containerColor = SquadSurface,
                                contentColor = SquadWhite,
                                modifier = Modifier
                                    .fillMaxHeight()
                                    .statusBarsPadding()
                                    .navigationBarsPadding()
                            ) {
                                Spacer(Modifier.height(16.dp))
                                PrimaryTabs.forEach { tab ->
                                    val selected = currentRoute == tab.route
                                    NavigationRailItem(
                                        selected = selected,
                                        onClick = { navigateToTab(tab.route) },
                                        icon = {
                                            Icon(
                                                imageVector = if (selected) tab.selectedIcon else tab.unselectedIcon,
                                                contentDescription = stringResource(tab.labelRes)
                                            )
                                        },
                                        label = { Text(stringResource(tab.labelRes)) },
                                        colors = NavigationRailItemDefaults.colors(
                                            selectedIconColor = SquadCharcoal,
                                            selectedTextColor = SquadGold,
                                            indicatorColor = SquadGold,
                                            unselectedIconColor = SquadTextMuted,
                                            unselectedTextColor = SquadTextMuted
                                        )
                                    )
                                }
                            }
                        }

                        NavHost(
                            navController = navController,
                            startDestination = Routes.HOME,
                            modifier = Modifier.weight(1f)
                        ) {
                            composable(Routes.HOME) {
                                HomeScreen(
                                    uiState = uiState,
                                    onRefresh = viewModel::refreshAllAuthenticatedData,
                                    onOpenNotifications = { navigateSubRoute(Routes.NOTIFICATIONS) },
                                    onOpenMenu = { scope.launch { drawerState.open() } },
                                    onUpdatePhotoClick = { showPhotoSheet = true },
                                    onNavigateRoute = ::navigateSubRoute,
                                    onNavigateTarget = ::navigateFromNotification,
                                    onOpenMemberProfile = { id -> navigateSubRoute(Routes.socialProfile(id)) },
                                    onCreateEphemeralStory = viewModel::postEphemeralStory,
                                    onOpenExternalLink = ::openExternalHttpsLink
                                )
                            }

                            composable(Routes.DIRECTORY) {
                                DirectoryScreen(
                                    uiState = uiState,
                                    onRefresh = viewModel::refreshSquad,
                                    onOpenNotifications = { navigateSubRoute(Routes.NOTIFICATIONS) },
                                    onOpenMenu = { scope.launch { drawerState.open() } },
                                    onOpenMemberProfile = { id -> navigateSubRoute(Routes.socialProfile(id)) },
                                    onToggleFollow = viewModel::toggleFollow,
                                    onWhatsAppClick = { phone ->
                                        if (!viewModel.fileTransferManager.openWhatsApp(phone)) {
                                            scope.launch { snackbarHostState.showSnackbar("WhatsApp or browser not available for this contact.") }
                                        }
                                    },
                                    onEmailClick = { email ->
                                        if (!viewModel.fileTransferManager.openEmail(email)) {
                                            scope.launch { snackbarHostState.showSnackbar("No email app installed on this device.") }
                                        }
                                    }
                                )
                            }

                            composable(Routes.FEED) {
                                FeedScreen(
                                    uiState = uiState,
                                    onRefresh = viewModel::refreshSquad,
                                    onOpenNotifications = { navigateSubRoute(Routes.NOTIFICATIONS) },
                                    onOpenMenu = { scope.launch { drawerState.open() } },
                                    onOpenAuthorProfile = { id -> navigateSubRoute(Routes.socialProfile(id)) },
                                    onOpenStories = { storyId -> navigateSubRoute(Routes.stories(storyId)) },
                                    onCreateEphemeralStory = viewModel::postEphemeralStory,
                                    onUploadDraftMedia = viewModel::uploadRawMediaForDraft,
                                    onRemoveDraftMedia = viewModel::removeDraftMedia,
                                    onUpdateDraftText = viewModel::updateDraftText,
                                    onCreatePost = viewModel::createSquadPost,
                                    onToggleLike = viewModel::toggleLike,
                                    onReact = viewModel::reactToPost,
                                    onAddComment = viewModel::addComment,
                                    onVotePoll = viewModel::votePoll,
                                    onRepost = viewModel::repostPost,
                                    onToggleSave = viewModel::toggleSave,
                                    onReportPost = viewModel::reportPost,
                                    onEditOwnPost = viewModel::editOwnPost,
                                    onDeleteOwnPost = viewModel::deleteOwnPost
                                )
                            }

                            composable(Routes.PROFILE) {
                                ProfileScreen(
                                    uiState = uiState,
                                    onRefresh = viewModel::refreshWorkspace,
                                    onOpenNotifications = { navigateSubRoute(Routes.NOTIFICATIONS) },
                                    onOpenMenu = { scope.launch { drawerState.open() } },
                                    onUpdatePhotoClick = { showPhotoSheet = true },
                                    onUpdateContactDetails = viewModel::updateContactDetails,
                                    onOpenOwnSocialProfile = { id -> navigateSubRoute(Routes.socialProfile(id)) },
                                    onNavigateRoute = ::navigateSubRoute
                                )
                            }

                            composable(
                                route = Routes.SOCIAL_PROFILE,
                                arguments = listOf(navArgument("employeeId") { type = NavType.StringType })
                            ) { entry ->
                                val empId = entry.arguments?.getString("employeeId").orEmpty()
                                SocialProfileScreen(
                                    employeeId = empId,
                                    uiState = uiState,
                                    onBack = { navController.popBackStack() },
                                    onToggleFollow = viewModel::toggleFollow,
                                    onUpdateSocialProfile = viewModel::updateSocialProfile,
                                    onWhatsApp = { viewModel.fileTransferManager.openWhatsApp(it) },
                                    onEmail = { viewModel.fileTransferManager.openEmail(it) },
                                    onToggleLike = viewModel::toggleLike,
                                    onReact = viewModel::reactToPost,
                                    onVotePoll = viewModel::votePoll,
                                    onToggleSave = viewModel::toggleSave,
                                    onReportPost = viewModel::reportPost,
                                    onDeleteOwnPost = viewModel::deleteOwnPost
                                )
                            }

                            composable(Routes.NOTIFICATIONS) {
                                NotificationsScreen(
                                    uiState = uiState,
                                    onBack = { navController.popBackStack() },
                                    onRefresh = viewModel::refreshSquad,
                                    onMarkRead = viewModel::markNotificationRead,
                                    onMarkAllRead = viewModel::markAllVisibleNotificationsReadSequential,
                                    onClearToHistory = viewModel::clearNotificationToHistory,
                                    onRestoreFromHistory = viewModel::restoreNotificationFromHistory,
                                    onClearHistory = viewModel::clearNotificationHistory,
                                    onNavigateTarget = ::navigateFromNotification,
                                    onOpenExternalLink = ::openExternalHttpsLink
                                )
                            }

                            composable(
                                route = Routes.STORIES,
                                arguments = listOf(navArgument("initialId") { type = NavType.StringType })
                            ) { entry ->
                                val initialId = entry.arguments?.getString("initialId").orEmpty()
                                StoriesScreen(
                                    uiState = uiState,
                                    initialStoryId = initialId,
                                    onBack = { navController.popBackStack() },
                                    onRefresh = viewModel::refreshSquad,
                                    onOpenNotifications = { navigateSubRoute(Routes.NOTIFICATIONS) },
                                    onOpenAuthorProfile = { id -> navigateSubRoute(Routes.socialProfile(id)) },
                                    onToggleLike = viewModel::toggleLike,
                                    onToggleSave = viewModel::toggleSave,
                                    onCreateEphemeralStory = viewModel::postEphemeralStory,
                                    onDeleteEphemeralStory = viewModel::deleteEphemeralStory,
                                    onPurgeExpired = viewModel::purgeExpiredStories
                                )
                            }

                            listOf(Routes.REWARDS, Routes.SPEAK_UP, Routes.DNA, Routes.CAREERS).forEach { route ->
                                composable(route) {
                                    EngagementScreen(route, uiState, viewModel, onBack = { navController.popBackStack() })
                                }
                            }
                            composable(Routes.PAYSLIPS) {
                                PayslipsScreen(
                                    uiState = uiState,
                                    onBack = {
                                        viewModel.clearFocusedTarget()
                                        navController.popBackStack()
                                    },
                                    onRefresh = viewModel::refreshWorkspace,
                                    onExportPayslip = viewModel::exportPayslipPdf
                                )
                            }

                            composable(Routes.INSURANCE) {
                                InsuranceScreen(
                                    uiState = uiState,
                                    onBack = { navController.popBackStack() },
                                    onRefresh = viewModel::refreshWorkspace,
                                    onExportInsuranceCard = viewModel::exportInsuranceCard
                                )
                            }

                            composable(Routes.DOCUMENTS) {
                                DocumentsScreen(
                                    uiState = uiState,
                                    onBack = { navController.popBackStack() },
                                    onRefresh = viewModel::refreshWorkspace,
                                    onExportDocument = viewModel::exportDocument
                                )
                            }

                            composable(Routes.ASSETS) {
                                AssetsScreen(
                                    uiState = uiState,
                                    onBack = { navController.popBackStack() },
                                    onRefresh = viewModel::refreshWorkspace
                                )
                            }

                            composable(Routes.BANK_DETAILS) {
                                BankDetailsScreen(
                                    uiState = uiState,
                                    onBack = {
                                        viewModel.clearFocusedTarget()
                                        navController.popBackStack()
                                    },
                                    onRefresh = viewModel::refreshWorkspace,
                                    onSubmitUpdate = viewModel::submitBankUpdate
                                )
                            }

                            composable(Routes.LEAVE_REQUESTS) {
                                LeaveRequestsScreen(
                                    uiState = uiState,
                                    onBack = {
                                        viewModel.clearFocusedTarget()
                                        navController.popBackStack()
                                    },
                                    onRefresh = viewModel::refreshWorkspace,
                                    onSubmitLeave = viewModel::submitLeaveRequest
                                )
                            }

                            composable(Routes.HR_REQUESTS) {
                                HrRequestsScreen(
                                    uiState = uiState,
                                    onBack = {
                                        viewModel.clearFocusedTarget()
                                        navController.popBackStack()
                                    },
                                    onRefresh = viewModel::refreshWorkspace,
                                    onSubmitGeneralRequest = viewModel::submitGeneralHrRequest
                                )
                            }

                            composable(Routes.REIMBURSEMENTS) {
                                ReimbursementsScreen(
                                    uiState = uiState,
                                    onBack = {
                                        viewModel.clearFocusedTarget()
                                        navController.popBackStack()
                                    },
                                    onRefresh = viewModel::refreshWorkspace,
                                    onExportBill = viewModel::exportReimbursementBill,
                                    onDeletePendingClaim = viewModel::deletePendingReimbursement,
                                    onSubmitReimbursement = viewModel::submitReimbursement
                                )
                            }
                        }
                    }

                    // Offline status banner (auto-refreshes when reconnecting)
                    AnimatedVisibility(
                        visible = !uiState.isOnline,
                        enter = fadeIn() + slideInVertically { -it },
                        exit = fadeOut() + slideOutVertically { -it },
                        modifier = Modifier
                            .align(Alignment.TopCenter)
                            .statusBarsPadding()
                            .padding(top = 64.dp, start = 20.dp, end = 20.dp)
                    ) {
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = SquadSurfaceElevated.copy(alpha = 0.96f),
                            border = BorderStroke(1.dp, SquadError.copy(alpha = 0.55f)),
                            shadowElevation = 8.dp
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(Icons.Rounded.CloudOff, null, tint = SquadError, modifier = Modifier.size(16.dp))
                                Text(
                                    text = "Offline — waiting for connection",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = SquadWhite
                                )
                            }
                        }
                    }

                    // Premium Floating Capsule Bottom Navigation Bar
                    if (!useNavigationRail && isTopLevelTab) {
                        FloatingSquadNavBar(
                            currentRoute = currentRoute,
                            onSelectTab = ::navigateToTab,
                            modifier = Modifier
                                .align(Alignment.BottomCenter)
                                .navigationBarsPadding()
                                .padding(horizontal = 20.dp, vertical = 12.dp)
                        )
                    }
                }
            }
        }
    }

    if (showPhotoSheet) {
        PhotoSourceBottomSheet(
            onDismiss = { showPhotoSheet = false },
            onTakePhoto = { launchCameraFlow() },
            onPickGallery = {
                photoPickerLauncher.launch(
                    PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                )
            }
        )
    }

    if (uiState.showUpdateModal) {
        AppUpdateDialog(
            settings = uiState.squad.settings,
            updateAvailable = uiState.updateAvailable,
            currentVersion = BuildConfig.VERSION_NAME,
            onOpenDownloadUrl = ::openExternalHttpsLink,
            onDismissOptional = viewModel::dismissOptionalUpdateDialog
        )
    } else {
        val nextPopup = remember(
            uiState.squad.announcements,
            uiState.dismissedPopupIdsInSession,
            uiState.currentEmployeeId
        ) {
            viewModel.nextVisiblePopup()
        }
        if (nextPopup != null) {
            AdminAnnouncementDialog(
                announcement = nextPopup,
                onDismiss = { viewModel.dismissPopup(nextPopup) },
                onNavigateRoute = { serverRoute ->
                    viewModel.dismissPopup(nextPopup)
                    navigateSubRoute(mapServerRoute(serverRoute))
                },
                onOpenExternalLink = { link ->
                    viewModel.dismissPopup(nextPopup)
                    openExternalHttpsLink(link)
                }
            )
        }
    }

    if (showSignOutDialog) {
        AlertDialog(
            onDismissRequest = { showSignOutDialog = false },
            containerColor = SquadSurface,
            titleContentColor = SquadWhite,
            textContentColor = SquadTextSecondary,
            title = { Text("Sign out of Shreyas Squad?") },
            text = {
                Text("Your encrypted session cookie, cached images, and temporary downloaded files will be cleared from this device to protect your privacy.")
            },
            confirmButton = {
                Button(
                    onClick = {
                        showSignOutDialog = false
                        viewModel.signOut()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = SquadError, contentColor = SquadWhite),
                    modifier = Modifier.testTag("confirm_sign_out_button")
                ) {
                    Text("Sign Out", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showSignOutDialog = false }) {
                    Text("Cancel", color = SquadTextSecondary)
                }
            }
        )
    }
}

@Composable
private fun FloatingSquadNavBar(
    currentRoute: String,
    onSelectTab: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val haptics = LocalHapticFeedback.current
    val reducedMotion = LocalReducedMotion.current

    Surface(
        modifier = modifier
            .fillMaxWidth()
            .testTag("bottom_navigation_bar"),
        shape = RoundedCornerShape(999.dp),
        color = SquadSurface.copy(alpha = 0.94f),
        border = BorderStroke(1.dp, SquadOutline.copy(alpha = 0.7f)),
        shadowElevation = 14.dp
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.SpaceEvenly,
            verticalAlignment = Alignment.CenterVertically
        ) {
            PrimaryTabs.forEach { tab ->
                val selected = currentRoute == tab.route
                val pillColor by animateColorAsState(
                    targetValue = if (selected) SquadGold else SquadSurface.copy(alpha = 0f),
                    label = "tabPillColor"
                )
                val contentColor by animateColorAsState(
                    targetValue = if (selected) SquadCharcoal else SquadTextSecondary,
                    label = "tabContentColor"
                )
                val horizPadding by animateDpAsState(
                    targetValue = if (selected) 16.dp else 12.dp,
                    animationSpec = if (reducedMotion) spring(stiffness = Spring.StiffnessHigh) else spring(
                        dampingRatio = Spring.DampingRatioMediumBouncy,
                        stiffness = Spring.StiffnessMediumLow
                    ),
                    label = "tabPadding"
                )

                Box(
                    modifier = Modifier
                        .height(48.dp)
                        .clip(CircleShape)
                        .background(pillColor)
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null
                        ) {
                            if (!selected) {
                                haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                onSelectTab(tab.route)
                            }
                        }
                        .padding(horizontal = horizPadding)
                        .testTag("nav_tab_${tab.route}"),
                    contentAlignment = Alignment.Center
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = if (selected) tab.selectedIcon else tab.unselectedIcon,
                            contentDescription = stringResource(tab.labelRes),
                            tint = contentColor,
                            modifier = Modifier.size(21.dp)
                        )
                        if (selected) {
                            Text(
                                text = stringResource(tab.labelRes),
                                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                                color = contentColor,
                                maxLines = 1
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SquadNavigationDrawerContent(
    uiState: ShreyasUiState,
    currentRoute: String,
    onNavigate: (String) -> Unit,
    onAppUpdatesClick: () -> Unit,
    onSignOutClick: () -> Unit
) {
    val employee = uiState.activeEmployee

    ModalDrawerSheet(
        drawerContainerColor = SquadSurface,
        drawerContentColor = SquadWhite,
        modifier = Modifier.width(312.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 14.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            SquadBrandLogo(
                compact = false,
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
            )

            Spacer(Modifier.height(6.dp))

            Surface(
                shape = RoundedCornerShape(18.dp),
                color = SquadSurfaceElevated,
                border = BorderStroke(1.dp, SquadOutlineSubtle),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    MemberAvatar(
                        photoUrl = uiState.authenticatedEmployeePhoto,
                        fullName = employee?.fullName ?: uiState.session?.displayName ?: "Member",
                        size = 46.dp,
                        highlightBorderColor = SquadGold
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = employee?.fullName ?: uiState.session?.displayName ?: "Employee",
                            style = MaterialTheme.typography.titleSmall,
                            color = SquadWhite
                        )
                        if (!employee?.designation.isNullOrBlank()) {
                            Text(
                                text = employee!!.designation,
                                style = MaterialTheme.typography.bodySmall,
                                color = SquadTextSecondary
                            )
                        }
                    }
                }
            }

            Spacer(Modifier.height(10.dp))
            Text(
                text = "SQUAD",
                style = MaterialTheme.typography.labelSmall,
                color = SquadTextMuted,
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
            )

            val squadItems = listOf(
                Triple(Routes.HOME, "Home", Icons.Rounded.Home),
                Triple(Routes.DIRECTORY, "Employee Directory", Icons.Rounded.Groups),
                Triple(Routes.FEED, "Feed", Icons.Rounded.DynamicFeed),
                Triple(Routes.NOTIFICATIONS, "Notifications", Icons.Rounded.Notifications)
            )

            squadItems.forEach { (route, label, icon) ->
                DrawerNavItem(route, label, icon, currentRoute, onNavigate)
            }

            Spacer(Modifier.height(6.dp))
            Text(
                text = "MY HR WORKSPACE",
                style = MaterialTheme.typography.labelSmall,
                color = SquadTextMuted,
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
            )

            val workspaceItems = listOf(
                Triple(Routes.REWARDS, "Squad Rewards", Icons.Rounded.Badge),
                Triple(Routes.SPEAK_UP, "Speak Up", Icons.Rounded.SupportAgent),
                Triple(Routes.DNA, "Shreyas DNA", Icons.Rounded.HealthAndSafety),
                Triple(Routes.CAREERS, "Careers", Icons.Rounded.FolderOpen),
                Triple(Routes.PROFILE, "My Profile", Icons.Rounded.Person),
                Triple(Routes.PAYSLIPS, "My Payslips", Icons.Rounded.ReceiptLong),
                Triple(Routes.INSURANCE, "My Insurance", Icons.Rounded.HealthAndSafety),
                Triple(Routes.DOCUMENTS, "My Documents", Icons.Rounded.FolderOpen),
                Triple(Routes.ASSETS, "My Assets", Icons.Rounded.Devices),
                Triple(Routes.BANK_DETAILS, "Bank Details", Icons.Rounded.AccountBalance),
                Triple(Routes.REIMBURSEMENTS, "Reimbursements", Icons.Rounded.Badge),
                Triple(Routes.LEAVE_REQUESTS, "Leave Requests", Icons.Rounded.EventAvailable),
                Triple(Routes.HR_REQUESTS, "HR Requests", Icons.Rounded.SupportAgent)
            )

            workspaceItems.forEach { (route, label, icon) ->
                DrawerNavItem(route, label, icon, currentRoute, onNavigate)
            }

            Spacer(Modifier.height(8.dp))
            HorizontalDivider(color = SquadOutlineSubtle)
            Spacer(Modifier.height(6.dp))

            NavigationDrawerItem(
                label = {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("App Updates")
                        if (uiState.updateAvailable) {
                            Surface(shape = CircleShape, color = SquadGold) {
                                Text(
                                    text = "NEW",
                                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                    color = SquadCharcoal,
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 1.dp)
                                )
                            }
                        }
                    }
                },
                icon = { Icon(Icons.Rounded.SystemUpdate, null) },
                selected = false,
                onClick = onAppUpdatesClick,
                colors = NavigationDrawerItemDefaults.colors(
                    unselectedContainerColor = SquadSurface,
                    unselectedIconColor = SquadGold,
                    unselectedTextColor = SquadWhite
                ),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.testTag("drawer_item_app_updates")
            )

            Row(
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(Icons.Rounded.Shield, null, tint = SquadTextMuted, modifier = Modifier.size(16.dp))
                Text(
                    text = "HTTPS + Android Keystore Session",
                    style = MaterialTheme.typography.bodySmall,
                    color = SquadTextMuted
                )
            }

            NavigationDrawerItem(
                label = { Text(stringResource(R.string.action_sign_out), fontWeight = FontWeight.SemiBold) },
                icon = { Icon(Icons.AutoMirrored.Rounded.Logout, null) },
                selected = false,
                onClick = onSignOutClick,
                colors = NavigationDrawerItemDefaults.colors(
                    unselectedContainerColor = SquadSurface,
                    unselectedIconColor = SquadError,
                    unselectedTextColor = SquadError
                ),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.testTag("drawer_sign_out_button")
            )
        }
    }
}

@Composable
private fun DrawerNavItem(
    route: String,
    label: String,
    icon: ImageVector,
    currentRoute: String,
    onNavigate: (String) -> Unit
) {
    NavigationDrawerItem(
        label = { Text(label) },
        icon = { Icon(icon, null) },
        selected = currentRoute == route,
        onClick = { onNavigate(route) },
        colors = NavigationDrawerItemDefaults.colors(
            selectedContainerColor = SquadGoldMuted,
            selectedIconColor = SquadGold,
            selectedTextColor = SquadGold,
            unselectedContainerColor = SquadSurface,
            unselectedIconColor = SquadTextSecondary,
            unselectedTextColor = SquadWhite
        ),
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier.testTag("drawer_item_$route")
    )
}
