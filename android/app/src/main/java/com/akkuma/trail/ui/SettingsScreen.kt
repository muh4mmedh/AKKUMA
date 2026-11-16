package com.akkuma.trail.ui

import android.content.Context
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.ui.text.font.FontWeight
import com.akkuma.trail.domain.formatDate
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.akkuma.trail.domain.formatDateTime
import java.time.LocalDate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private val THEME_NAMES = linkedMapOf("dark" to "Dark", "light" to "Light", "system" to "Follow the phone")

private const val MAX_BACKUP_BYTES = 50 * 1024 * 1024

private suspend fun write(context: Context, uri: Uri, text: String): Boolean = withContext(Dispatchers.IO) {
    runCatching {
        context.contentResolver.openOutputStream(uri, "wt")!!.use { it.write(text.toByteArray()) }
    }.isSuccess
}

private suspend fun read(context: Context, uri: Uri): String? = withContext(Dispatchers.IO) {
    runCatching {
        context.contentResolver.openInputStream(uri)!!.use { input ->
            val bytes = input.readNBytesCompat(MAX_BACKUP_BYTES + 1)
            require(bytes.size <= MAX_BACKUP_BYTES)
            bytes.toString(Charsets.UTF_8)
        }
    }.getOrNull()
}

private fun java.io.InputStream.readNBytesCompat(limit: Int): ByteArray {
    val out = java.io.ByteArrayOutputStream()
    val buffer = ByteArray(64 * 1024)
    while (out.size() < limit) {
        val n = read(buffer, 0, minOf(buffer.size, limit - out.size()))
        if (n < 0) break
        out.write(buffer, 0, n)
    }
    return out.toByteArray()
}

@Composable
fun SettingsScreen(state: UiState, vm: MainViewModel, nav: Nav) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var pendingRestore by remember { mutableStateOf<String?>(null) }
    var pickingTheme by remember { mutableStateOf(false) }
    val mode by vm.themeMode.collectAsStateWithLifecycle()

    val saveBackup = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        if (uri != null) scope.launch {
            vm.message.value = if (write(context, uri, vm.backupJson())) "Backup saved" else "Could not save the backup"
        }
    }
    val saveCsv = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/csv")) { uri ->
        if (uri != null) scope.launch {
            vm.message.value = if (write(context, uri, vm.csv())) "CSV saved" else "Could not save the CSV"
        }
    }
    val openBackup = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) scope.launch {
            val text = read(context, uri)
            if (text == null) vm.message.value = "Could not read that file. Your data was not changed." else pendingRestore = text
        }
    }

    SubScreen("Settings", nav::back) { padding ->
        Column(Modifier.fillMaxSize().padding(padding).verticalScroll(rememberScrollState())) {
            SectionTitle("Profile")
            Block {
                SettingLine("Profiles", "${state.profile?.name.orEmpty()} is open · ${state.profiles.count { !it.archived }} in total") { nav.go("profiles") }
                Line()
                SettingLine("Categories", "${state.categories.count { !it.archived }} in ${state.profile?.name.orEmpty()}") { nav.go("categories") }
                Line()
                SettingLine("Trash", if (state.trash.isEmpty()) "Empty" else "${state.trash.size} deleted ${if (state.trash.size == 1) "entry" else "entries"}") { nav.go("trash") }
            }
            SectionTitle("Appearance")
            Block {
                SettingLine("Theme", THEME_NAMES[mode] ?: "Dark") { pickingTheme = true }
            }
            SectionTitle("Currency")
            Block {
                SettingLine(
                    "Exchange rates",
                    if (state.ratesAt == 0L) "Not downloaded yet. Tap to get them." else "Updated ${formatDateTime(state.ratesAt)}. Tap to refresh.",
                ) { vm.refreshRates() }
                Line()
                SettingLine("Currency converter", "Convert between any two currencies") { nav.go("converter") }
            }
            SectionTitle("Your data")
            Block {
                SettingLine("Back up to a file", "Saves every profile, including edit history") { saveBackup.launch("trail-backup-${LocalDate.now()}.json") }
                Line()
                SettingLine("Restore from a file", "Replaces everything in the app with a backup") { openBackup.launch(arrayOf("application/json", "text/*", "application/octet-stream", "*/*")) }
                Line()
                SettingLine("Export as CSV", "Entries of ${state.profile?.name.orEmpty()}, for spreadsheets") { saveCsv.launch("trail-entries-${LocalDate.now()}.csv") }
            }
            Spacer(Modifier.height(24.dp))
        }
    }

    if (pickingTheme) PickerDialog("Theme", THEME_NAMES.keys.toList(), { THEME_NAMES.getValue(it) }, { vm.setThemeMode(it) }, { pickingTheme = false })
    pendingRestore?.let { text ->
        ConfirmDialog(
            "Replace all data?",
            "Every profile currently in the app (${state.allEntries.size} entries in total) will be replaced by the backup. This cannot be undone.",
            "Replace", { vm.restoreBackup(text) }, { pendingRestore = null },
        )
    }
}

@Composable
private fun Line() = HorizontalDivider(Modifier.padding(start = 16.dp), color = MaterialTheme.colorScheme.outlineVariant)

@Composable
private fun SettingLine(title: String, subtitle: String, onClick: () -> Unit) {
    Column(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 14.dp)) {
        Text(title, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium)
        Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
fun CategoriesScreen(state: UiState, vm: MainViewModel, nav: Nav) {
    var adding by remember { mutableStateOf(false) }
    var renaming by remember { mutableStateOf<Long?>(null) }
    SubScreen(
        "Categories", nav::back,
        floatingActionButton = { FloatingActionButton(onClick = { adding = true }) { Icon(Icons.Filled.Add, "Add category") } },
    ) { padding ->
        LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(bottom = 96.dp)) {
            itemsIndexed(state.categories, key = { _, c -> c.id }) { i, c ->
                GroupItem(i, state.categories.size, dividerInset = 16) {
                    Row(
                        Modifier.fillMaxWidth().clickable { renaming = c.id }.padding(start = 16.dp, end = 8.dp, top = 4.dp, bottom = 4.dp),
                        verticalAlignment = androidx.compose.ui.Alignment.CenterVertically,
                    ) {
                        Text(
                            c.name + if (c.archived) " (archived)" else "", Modifier.weight(1f),
                            color = if (c.archived) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onSurface,
                        )
                        TextButton(onClick = { vm.saveCategory(c.copy(archived = !c.archived)) }) { Text(if (c.archived) "Unarchive" else "Archive") }
                    }
                }
            }
            item { EmptyHint("Tap a category to rename it. Archived categories stay on old entries but are not offered for new ones.") }
        }
    }
    if (adding) NameDialog("New category", onSave = { vm.addCategory(it) }, onDismiss = { adding = false })
    state.categories.find { it.id == renaming }?.let { c ->
        NameDialog("Rename category", c.name, { vm.saveCategory(c.copy(name = it)) }, { renaming = null })
    }
}

@Composable
fun TrashScreen(state: UiState, nav: Nav) {
    SubScreen("Trash", nav::back) { padding ->
        LazyColumn(Modifier.fillMaxSize().padding(padding)) {
            if (state.trash.isEmpty()) item { EmptyHint("Nothing here. Deleted entries appear in this list and can be restored.") }
            itemsIndexed(state.trash, key = { _, e -> e.id }) { i, e ->
                GroupItem(i, state.trash.size) { EntryRow(state, e, trailing = "Deleted ${formatDate(e.deletedAt!!)}") { nav.go("entry/${e.id}") } }
            }
        }
    }
}
