package com.example

import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.example.ui.ShreyasSquadRoot
import com.example.ui.state.AuthState
import com.example.ui.state.MainViewModel
import com.example.ui.theme.ShreyasSquadTheme
import com.example.util.ProvideMotionPreferences

class MainActivity : ComponentActivity() {

    private val viewModel: MainViewModel by viewModels {
        val container = (application as ShreyasSquadApp).container
        MainViewModel.provideFactory(
            container.repository,
            container.fileTransferManager,
            container.dismissalStore,
            container.notificationHistoryStore,
            container.ephemeralStoryStore,
            container.connectivityObserver
        )
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        val splashScreen = installSplashScreen()
        super.onCreate(savedInstanceState)

        splashScreen.setKeepOnScreenCondition {
            viewModel.uiState.value.authState is AuthState.Checking
        }

        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT)
        )

        setContent {
            ShreyasSquadTheme {
                ProvideMotionPreferences {
                    ShreyasSquadRoot(viewModel = viewModel)
                }
            }
        }
    }
}
