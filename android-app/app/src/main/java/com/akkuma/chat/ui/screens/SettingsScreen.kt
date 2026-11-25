package com.akkuma.chat.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Card
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.akkuma.chat.data.AppSettings
import com.akkuma.chat.data.ThemeMode
import com.akkuma.chat.ui.ChatViewModel
import kotlin.math.roundToInt

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(vm: ChatViewModel, onBack: () -> Unit) {
    val s by vm.settings.collectAsStateWithLifecycle()
    var confirmClear by remember { mutableStateOf(false) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Settings") },
                navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Back") } },
            )
        },
    ) { padding ->
        Column(
            Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Section("Assistant") {
                var prompt by remember { mutableStateOf(s.systemPrompt) }
                OutlinedTextField(
                    value = prompt,
                    onValueChange = { prompt = it; vm.updateSettings { st -> st.copy(systemPrompt = it) } },
                    label = { Text("System prompt") },
                    minLines = 3,
                    modifier = Modifier.fillMaxWidth(),
                )
                TextButton(onClick = {
                    prompt = AppSettings.DEFAULT_SYSTEM_PROMPT
                    vm.updateSettings { it.copy(systemPrompt = AppSettings.DEFAULT_SYSTEM_PROMPT) }
                }) { Text("Reset to default") }
                SwitchRow("Thinking mode", "Let the model reason before answering (slower, often smarter).", s.thinking) {
                    vm.updateSettings { st -> st.copy(thinking = it) }
                }
                SwitchRow("Show thought process", "Display the model's reasoning above each answer.", s.showReasoning) {
                    vm.updateSettings { st -> st.copy(showReasoning = it) }
                }
            }

            Section("Generation") {
                SliderRow("Temperature", s.temperature, 0f..2f, steps = 39, format = { "%.2f".format(it) }) { v ->
                    vm.updateSettings { it.copy(temperature = v) }
                }
                SliderRow("Top-p", s.topP, 0.1f..1f, steps = 17, format = { "%.2f".format(it) }) { v ->
                    vm.updateSettings { it.copy(topP = v) }
                }
                SliderRow("Top-k", s.topK.toFloat(), 0f..100f, steps = 19, format = { it.roundToInt().toString() }) { v ->
                    vm.updateSettings { it.copy(topK = v.roundToInt()) }
                }
                SliderRow("Min-p", s.minP, 0f..0.3f, steps = 29, format = { "%.2f".format(it) }) { v ->
                    vm.updateSettings { it.copy(minP = v) }
                }
                SliderRow("Repeat penalty", s.repeatPenalty, 1f..1.5f, steps = 49, format = { "%.2f".format(it) }) { v ->
                    vm.updateSettings { it.copy(repeatPenalty = v) }
                }
                SliderRow("Max reply length", s.maxTokens.toFloat(), 256f..8192f, steps = 30, format = { "${it.roundToInt()} tokens" }) { v ->
                    vm.updateSettings { it.copy(maxTokens = (v / 256).roundToInt() * 256) }
                }
            }

            Section("Performance") {
                Text(
                    "Changing these reloads the model.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                SliderRow("Context size", s.contextSize.toFloat(), 1024f..16384f, steps = 14, format = { "${it.roundToInt()} tokens" }, commitOnRelease = true) { v ->
                    vm.updateSettings { it.copy(contextSize = (v / 1024).roundToInt() * 1024) }
                }
                SliderRow("CPU threads", s.threads.toFloat(), 0f..12f, steps = 11, format = { if (it < 0.5f) "Auto" else it.roundToInt().toString() }, commitOnRelease = true) { v ->
                    vm.updateSettings { it.copy(threads = v.roundToInt()) }
                }
            }

            Section("Appearance") {
                SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                    val modes = ThemeMode.entries
                    modes.forEachIndexed { i, m ->
                        SegmentedButton(
                            selected = s.themeMode == m,
                            onClick = { vm.updateSettings { it.copy(themeMode = m) } },
                            shape = SegmentedButtonDefaults.itemShape(i, modes.size),
                        ) { Text(m.name.lowercase().replaceFirstChar { it.uppercase() }) }
                    }
                }
                SwitchRow("Dynamic color", "Use colors from your wallpaper (Android 12+).", s.dynamicColor) {
                    vm.updateSettings { st -> st.copy(dynamicColor = it) }
                }
            }

            Section("Data") {
                OutlinedButton(onClick = { confirmClear = true }, modifier = Modifier.fillMaxWidth()) {
                    Text("Delete all chats", color = MaterialTheme.colorScheme.error)
                }
            }
            Spacer(Modifier.height(24.dp))
        }
    }

    if (confirmClear) {
        AlertDialog(
            onDismissRequest = { confirmClear = false },
            title = { Text("Delete all chats?") },
            text = { Text("Every conversation will be permanently removed from this phone.") },
            confirmButton = { TextButton(onClick = { vm.deleteAllChats(); confirmClear = false }) { Text("Delete all") } },
            dismissButton = { TextButton(onClick = { confirmClear = false }) { Text("Cancel") } },
        )
    }
}

@Composable
private fun Section(title: String, content: @Composable () -> Unit) {
    Text(title, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(top = 8.dp))
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { content() }
    }
}

@Composable
private fun SwitchRow(title: String, subtitle: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.bodyLarge)
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Switch(checked = checked, onCheckedChange = onChange)
    }
}

@Composable
private fun SliderRow(
    label: String,
    value: Float,
    range: ClosedFloatingPointRange<Float>,
    steps: Int,
    format: (Float) -> String,
    commitOnRelease: Boolean = false,
    onChange: (Float) -> Unit,
) {
    var local by remember(value) { mutableFloatStateOf(value) }
    Column {
        Row {
            Text(label, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f))
            Text(format(local), style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary)
        }
        Slider(
            value = local,
            onValueChange = { local = it; if (!commitOnRelease) onChange(it) },
            onValueChangeFinished = { if (commitOnRelease) onChange(local) },
            valueRange = range,
            steps = steps,
        )
    }
}
