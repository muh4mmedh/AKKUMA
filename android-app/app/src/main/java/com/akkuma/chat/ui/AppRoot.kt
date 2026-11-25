package com.akkuma.chat.ui

import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.akkuma.chat.ui.screens.ChatScreen
import com.akkuma.chat.ui.screens.ModelsScreen
import com.akkuma.chat.ui.screens.SettingsScreen

@Composable
fun AppRoot(vm: ChatViewModel) {
    val engine by vm.engine.collectAsStateWithLifecycle()
    val screen by vm.screen.collectAsStateWithLifecycle()
    val toast by vm.toast.collectAsStateWithLifecycle()
    val context = LocalContext.current

    LaunchedEffect(toast) {
        toast?.let {
            Toast.makeText(context, it, Toast.LENGTH_LONG).show()
            vm.consumeToast()
        }
    }

    val firstRun = engine == EngineState.NoModel
    val target = if (firstRun) Screen.MODELS else screen

    BackHandler(enabled = !firstRun && screen != Screen.CHAT) { vm.navigate(Screen.CHAT) }

    AnimatedContent(target, transitionSpec = { fadeIn() togetherWith fadeOut() }, label = "screen") { s ->
        when (s) {
            Screen.CHAT -> ChatScreen(vm)
            Screen.SETTINGS -> SettingsScreen(vm, onBack = { vm.navigate(Screen.CHAT) })
            Screen.MODELS -> ModelsScreen(vm, firstRun = firstRun, onBack = { vm.navigate(Screen.CHAT) })
        }
    }
}
