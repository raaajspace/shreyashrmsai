package com.example.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.example.R
import com.example.ui.components.SquadBrandLogo
import com.example.ui.theme.SquadCharcoal
import com.example.ui.theme.SquadError
import com.example.ui.theme.SquadErrorContainer
import com.example.ui.theme.SquadGold
import com.example.ui.theme.SquadOutline
import com.example.ui.theme.SquadOutlineSubtle
import com.example.ui.theme.SquadSurface
import com.example.ui.theme.SquadTextMuted
import com.example.ui.theme.SquadTextSecondary
import com.example.ui.theme.SquadWhite
import com.example.util.LocalReducedMotion

@Composable
fun LoginScreen(
    isLoggingIn: Boolean,
    errorMessage: String?,
    sessionNotice: String?,
    onLogin: (String, String) -> Unit,
    onClearError: () -> Unit
) {
    var username by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var passwordVisible by rememberSaveable { mutableStateOf(false) }
    var revealed by remember { mutableStateOf(false) }

    val focusManager = LocalFocusManager.current
    val haptics = LocalHapticFeedback.current
    val reducedMotion = LocalReducedMotion.current

    LaunchedEffect(Unit) { revealed = true }

    val previewPainter = if (LocalInspectionMode.current) {
        painterResource(R.drawable.img_login_editorial_1798746643735)
    } else null

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(SquadCharcoal)
    ) {
        // Cinematic full-bleed architectural twilight photography
        AsyncImage(
            model = R.drawable.img_login_editorial_1798746643735,
            contentDescription = null,
            placeholder = previewPainter,
            error = previewPainter,
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize()
        )

        // Atmospheric obsidian gradient scrim ensuring effortless contrast
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        0.0f to SquadCharcoal.copy(alpha = 0.55f),
                        0.32f to SquadCharcoal.copy(alpha = 0.35f),
                        0.58f to SquadCharcoal.copy(alpha = 0.88f),
                        0.78f to SquadCharcoal.copy(alpha = 0.98f),
                        1.0f to SquadCharcoal
                    )
                )
        )

        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp, vertical = 20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Top editorial brand lockup
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .widthIn(max = 520.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                SquadBrandLogo()
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = SquadCharcoal.copy(alpha = 0.65f),
                    border = BorderStroke(1.dp, SquadOutline)
                ) {
                    Text(
                        text = "EMPLOYEE PORTAL",
                        style = MaterialTheme.typography.labelSmall,
                        color = SquadTextSecondary,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(72.dp))

            val contentBlock: @Composable () -> Unit = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .widthIn(max = 480.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    Text(
                        text = stringResource(R.string.login_headline),
                        style = MaterialTheme.typography.displayMedium,
                        color = SquadWhite
                    )
                    Text(
                        text = stringResource(R.string.login_subtitle),
                        style = MaterialTheme.typography.bodyLarge,
                        color = SquadTextSecondary
                    )

                    if (!sessionNotice.isNullOrBlank() && errorMessage.isNullOrBlank()) {
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = SquadSurface.copy(alpha = 0.92f),
                            border = BorderStroke(1.dp, SquadGold.copy(alpha = 0.35f))
                        ) {
                            Text(
                                text = sessionNotice,
                                style = MaterialTheme.typography.bodyMedium,
                                color = SquadGold,
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp)
                            )
                        }
                    }

                    if (!errorMessage.isNullOrBlank()) {
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = SquadErrorContainer,
                            border = BorderStroke(1.dp, SquadError.copy(alpha = 0.45f)),
                            modifier = Modifier.testTag("login_error_banner")
                        ) {
                            Text(
                                text = errorMessage,
                                style = MaterialTheme.typography.bodyMedium,
                                color = SquadError,
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp)
                            )
                        }
                    }

                    Surface(
                        shape = RoundedCornerShape(24.dp),
                        color = SquadSurface.copy(alpha = 0.92f),
                        border = BorderStroke(1.dp, SquadOutlineSubtle)
                    ) {
                        Column(
                            modifier = Modifier.padding(20.dp),
                            verticalArrangement = Arrangement.spacedBy(14.dp)
                        ) {
                            OutlinedTextField(
                                value = username,
                                onValueChange = {
                                    username = it
                                    if (errorMessage != null) onClearError()
                                },
                                label = { Text(stringResource(R.string.login_username_label)) },
                                leadingIcon = {
                                    Icon(
                                        imageVector = Icons.Rounded.Person,
                                        contentDescription = null,
                                        tint = SquadGold
                                    )
                                },
                                singleLine = true,
                                enabled = !isLoggingIn,
                                keyboardOptions = KeyboardOptions(
                                    keyboardType = KeyboardType.Email,
                                    imeAction = ImeAction.Next
                                ),
                                keyboardActions = KeyboardActions(
                                    onNext = { focusManager.moveFocus(FocusDirection.Down) }
                                ),
                                colors = squadTextFieldColors(),
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("login_username_input")
                            )

                            OutlinedTextField(
                                value = password,
                                onValueChange = {
                                    password = it
                                    if (errorMessage != null) onClearError()
                                },
                                label = { Text(stringResource(R.string.login_password_label)) },
                                leadingIcon = {
                                    Icon(
                                        imageVector = Icons.Rounded.Lock,
                                        contentDescription = null,
                                        tint = SquadGold
                                    )
                                },
                                trailingIcon = {
                                    IconButton(
                                        onClick = { passwordVisible = !passwordVisible },
                                        modifier = Modifier.testTag("login_password_toggle")
                                    ) {
                                        Icon(
                                            imageVector = if (passwordVisible) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                            contentDescription = stringResource(R.string.cd_password_toggle),
                                            tint = SquadTextSecondary
                                        )
                                    }
                                },
                                singleLine = true,
                                enabled = !isLoggingIn,
                                visualTransformation = if (passwordVisible) VisualTransformation.None else PasswordVisualTransformation(),
                                keyboardOptions = KeyboardOptions(
                                    keyboardType = KeyboardType.Password,
                                    imeAction = ImeAction.Done
                                ),
                                keyboardActions = KeyboardActions(
                                    onDone = {
                                        focusManager.clearFocus()
                                        onLogin(username, password)
                                    }
                                ),
                                colors = squadTextFieldColors(),
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("login_password_input")
                            )

                            Spacer(modifier = Modifier.height(4.dp))

                            Button(
                                onClick = {
                                    focusManager.clearFocus()
                                    haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                                    onLogin(username, password)
                                },
                                enabled = !isLoggingIn && username.isNotBlank() && password.isNotBlank(),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(54.dp)
                                    .testTag("login_submit_button"),
                                shape = RoundedCornerShape(16.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = SquadGold,
                                    contentColor = SquadCharcoal,
                                    disabledContainerColor = SquadGold.copy(alpha = 0.35f),
                                    disabledContentColor = SquadCharcoal.copy(alpha = 0.7f)
                                )
                            ) {
                                if (isLoggingIn) {
                                    CircularProgressIndicator(
                                        modifier = Modifier.size(20.dp),
                                        color = SquadCharcoal,
                                        strokeWidth = 2.5.dp
                                    )
                                    Spacer(Modifier.width(10.dp))
                                    Text(
                                        text = stringResource(R.string.login_signing_in),
                                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold)
                                    )
                                } else {
                                    Text(
                                        text = stringResource(R.string.login_sign_in),
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                                    )
                                }
                            }
                        }
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.VerifiedUser,
                            contentDescription = null,
                            tint = SquadTextMuted,
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = stringResource(R.string.login_security_note),
                            style = MaterialTheme.typography.bodySmall,
                            color = SquadTextMuted
                        )
                    }
                }
            }

            if (reducedMotion) {
                contentBlock()
            } else {
                AnimatedVisibility(
                    visible = revealed,
                    enter = fadeIn() + slideInVertically { it / 8 }
                ) {
                    contentBlock()
                }
            }
        }
    }
}

@Composable
fun squadTextFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = SquadGold,
    unfocusedBorderColor = SquadOutline,
    focusedLabelColor = SquadGold,
    unfocusedLabelColor = SquadTextSecondary,
    cursorColor = SquadGold,
    focusedTextColor = SquadWhite,
    unfocusedTextColor = SquadWhite,
    focusedContainerColor = Color(0xFF141619),
    unfocusedContainerColor = Color(0xFF141619)
)
