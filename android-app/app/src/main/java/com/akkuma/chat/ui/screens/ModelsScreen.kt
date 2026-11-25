package com.akkuma.chat.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material.icons.outlined.FolderOpen
import androidx.compose.material.icons.outlined.Memory
import androidx.compose.material.icons.outlined.WarningAmber
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.akkuma.chat.data.DownloadStatus
import com.akkuma.chat.data.ModelCatalog
import com.akkuma.chat.data.ModelVariant
import com.akkuma.chat.data.formatBytes
import com.akkuma.chat.ui.ChatViewModel
import com.akkuma.chat.ui.EngineState
import com.akkuma.chat.ui.components.AssistantAvatar

/**
 * Model setup: download a build of Inkling 2 Mini Uncensored, or point at a .gguf already on the phone.
 * Shown as the first screen when no model is configured.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ModelsScreen(vm: ChatViewModel, firstRun: Boolean, onBack: () -> Unit) {
    val download by vm.download.collectAsStateWithLifecycle()
    val settings by vm.settings.collectAsStateWithLifecycle()
    val engine by vm.engine.collectAsStateWithLifecycle()
    val ram = remember { vm.models.totalRamBytes() }
    val free = remember(download) { vm.models.freeStorageBytes() }
    val downloaded = remember(download, settings.modelLocation) { vm.models.downloadedVariants() }

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri != null) { vm.usePickedFile(uri); if (!firstRun) onBack() }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(if (firstRun) "" else "Models") },
                navigationIcon = {
                    if (!firstRun) IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Back") }
                },
            )
        },
    ) { padding ->
        Column(
            Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            if (firstRun) {
                AssistantAvatar(Modifier.size(56.dp))
                Text("Welcome to Akkuma", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.SemiBold)
                Text(
                    "A private AI chat that runs completely on your phone. Download the model once (Wi-Fi recommended) " +
                        "and then everything works offline.",
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)) {
                Row(Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.Memory, null)
                    Text(
                        "This phone: ${formatBytes(ram)} RAM · ${formatBytes(free)} free storage",
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.padding(start = 10.dp),
                    )
                }
            }

            if (settings.modelLocation.isNotBlank()) {
                Text("Current model", style = MaterialTheme.typography.titleMedium)
                Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp)) {
                        Text(settings.modelName.ifBlank { "Custom model" }, fontWeight = FontWeight.SemiBold)
                        Text(
                            when (val e = engine) {
                                is EngineState.Ready -> e.info
                                EngineState.Loading -> "Loading…"
                                is EngineState.Error -> e.message
                                else -> ""
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            TextButton(onClick = vm::reloadModel) { Text("Reload") }
                            TextButton(onClick = vm::forgetModel) { Text("Unload") }
                        }
                    }
                }
            }

            Text(ModelCatalog.MODEL_NAME, style = MaterialTheme.typography.titleMedium)
            Text(
                "26B mixture-of-experts model (3.4B active per token) from ${ModelVariant.REPO}. Pick the build that fits your phone.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )

            val running = download as? DownloadStatus.Running
            ModelCatalog.variants.forEach { v ->
                VariantCard(
                    variant = v,
                    ram = ram,
                    isDownloaded = v in downloaded,
                    inUse = settings.modelLocation == vm.models.localFile(v).absolutePath,
                    progress = running?.takeIf { it.variant == v },
                    otherDownloadRunning = running != null && running.variant != v,
                    onDownload = { vm.startDownload(v) },
                    onCancel = vm::cancelDownload,
                    onUse = { vm.useDownloaded(v); if (!firstRun) onBack() },
                    onDelete = { vm.deleteVariant(v) },
                )
            }
            (download as? DownloadStatus.Failed)?.let {
                Text(it.reason, color = MaterialTheme.colorScheme.error)
            }

            Spacer(Modifier.height(4.dp))
            Text("Already have a model?", style = MaterialTheme.typography.titleMedium)
            OutlinedButton(onClick = { picker.launch(arrayOf("*/*")) }, modifier = Modifier.fillMaxWidth()) {
                Icon(Icons.Outlined.FolderOpen, null)
                Spacer(Modifier.size(8.dp))
                Text("Choose a .gguf file from storage")
            }
            Text(
                "Any llama.cpp GGUF chat model works, including smaller ones (e.g. 1–4B) for phones with less RAM.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(Modifier.height(24.dp))
        }
    }
}

@Composable
private fun VariantCard(
    variant: ModelVariant,
    ram: Long,
    isDownloaded: Boolean,
    inUse: Boolean,
    progress: DownloadStatus.Running?,
    otherDownloadRunning: Boolean,
    onDownload: () -> Unit,
    onCancel: () -> Unit,
    onUse: () -> Unit,
    onDelete: () -> Unit,
) {
    val fits = ram >= variant.recommendedRamBytes
    Card(
        Modifier.fillMaxWidth(),
        colors = if (inUse) CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer)
        else CardDefaults.cardColors(),
    ) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(variant.label, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                Text(formatBytes(variant.sizeBytes), style = MaterialTheme.typography.labelLarge)
            }
            Text(variant.description, style = MaterialTheme.typography.bodySmall)
            if (!fits) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.WarningAmber, null, Modifier.size(16.dp), tint = MaterialTheme.colorScheme.error)
                    Text(
                        "May not run on this phone: about ${formatBytes(variant.recommendedRamBytes)} RAM recommended.",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.error,
                        modifier = Modifier.padding(start = 4.dp),
                    )
                }
            }
            when {
                progress != null -> {
                    val frac = if (progress.total > 0) progress.downloaded.toFloat() / progress.total else 0f
                    LinearProgressIndicator(progress = { frac }, modifier = Modifier.fillMaxWidth().padding(top = 4.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            "${formatBytes(progress.downloaded)} / ${formatBytes(progress.total)}" +
                                (progress.reason?.let { " · $it" } ?: ""),
                            style = MaterialTheme.typography.labelMedium,
                            modifier = Modifier.weight(1f),
                        )
                        TextButton(onClick = onCancel) { Text("Cancel") }
                    }
                }
                isDownloaded -> Row(verticalAlignment = Alignment.CenterVertically) {
                    if (inUse) {
                        Icon(Icons.Outlined.CheckCircle, null, tint = MaterialTheme.colorScheme.primary)
                        Text("In use", modifier = Modifier.padding(start = 6.dp).weight(1f))
                    } else {
                        Button(onClick = onUse) { Text("Use this model") }
                        Spacer(Modifier.weight(1f))
                    }
                    IconButton(onClick = onDelete) { Icon(Icons.Outlined.Delete, "Delete download") }
                }
                else -> Button(onClick = onDownload, enabled = !otherDownloadRunning) {
                    Icon(Icons.Outlined.Download, null)
                    Spacer(Modifier.size(6.dp))
                    Text("Download")
                }
            }
        }
    }
}
