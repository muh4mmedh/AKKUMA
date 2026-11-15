package com.akkuma.trail.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.text.KeyboardOptions
import com.akkuma.trail.data.Prefs
import com.akkuma.trail.domain.Profile
import com.akkuma.trail.domain.balance
import com.akkuma.trail.domain.formatAmount

/** The profile's initial on its accent colour. */
@Composable
fun ProfileDot(color: Int, name: String, size: Int = 32) {
    Box(Modifier.size(size.dp).background(accentColor(color), CircleShape), contentAlignment = Alignment.Center) {
        Text(
            name.trim().take(1).uppercase(), color = MaterialTheme.colorScheme.surface,
            fontWeight = FontWeight.SemiBold, fontSize = (size * 0.45).sp,
        )
    }
}

@Composable
private fun ProfileLine(state: UiState, p: Profile, trailing: @Composable () -> Unit = {}, onClick: () -> Unit) {
    val entries = state.entriesOf(p.id).filter { it.deletedAt == null }
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(start = 16.dp, end = 8.dp, top = 12.dp, bottom = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        ProfileDot(p.color, p.name, 40)
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f)) {
            Text(p.name + if (p.archived) " (archived)" else "", style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(
                "${p.homeCurrency} ${formatAmount(balance(entries))} · ${entries.size} ${if (entries.size == 1) "entry" else "entries"}",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        trailing()
    }
}

/** Quick switcher opened from Home's top bar. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProfileSheet(state: UiState, vm: MainViewModel, nav: Nav, onDismiss: () -> Unit) {
    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(Modifier.padding(bottom = 16.dp)) {
            Text("Profiles", style = MaterialTheme.typography.titleMedium, modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp))
            state.profiles.filter { !it.archived }.forEach { p ->
                ProfileLine(state, p, trailing = {
                    if (p.id == state.profile?.id) Icon(Icons.Filled.Check, "Active", tint = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(end = 12.dp))
                }) { vm.switchProfile(p.id); onDismiss() }
            }
            HorizontalDivider(Modifier.padding(vertical = 8.dp))
            TextButton(onClick = { onDismiss(); nav.go("profiles") }, modifier = Modifier.padding(horizontal = 8.dp)) {
                Text("Add or manage profiles")
            }
        }
    }
}

/** The profile manager: every ledger with its balance, and where they are added, edited, archived and deleted. */
@Composable
fun ProfilesScreen(state: UiState, vm: MainViewModel, nav: Nav) {
    var adding by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf<Long?>(null) }
    var deleting by remember { mutableStateOf<Long?>(null) }
    var menuFor by remember { mutableStateOf<Long?>(null) }
    val usable = state.profiles.count { !it.archived }

    SubScreen(
        "Profiles", nav::back,
        floatingActionButton = {
            ExtendedFloatingActionButton(onClick = { adding = true }, icon = { Icon(Icons.Filled.Add, null) }, text = { Text("New profile") })
        },
    ) { padding ->
        LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(bottom = 96.dp)) {
            item {
                Text(
                    "Each profile is a separate ledger with its own entries, people, categories and main currency.",
                    style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(horizontal = 28.dp).padding(top = 4.dp, bottom = 16.dp),
                )
            }
            val ordered = state.profiles.sortedBy { it.archived }
            itemsIndexed(ordered, key = { _, p -> p.id }) { i, p ->
                GroupItem(i, ordered.size, dividerInset = 70) { ProfileLine(state, p, trailing = {
                    if (p.id == state.profile?.id) {
                        Text("Active", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                    }
                    Box {
                        IconButton(onClick = { menuFor = p.id }) { Icon(Icons.Filled.MoreVert, "More for ${p.name}") }
                        DropdownMenu(menuFor == p.id, { menuFor = null }) {
                            DropdownMenuItem({ Text("Edit") }, { menuFor = null; editing = p.id })
                            if (!p.archived) {
                                // The last usable profile cannot be archived: the app always needs one open.
                                DropdownMenuItem({ Text("Archive") }, enabled = usable > 1, onClick = {
                                    menuFor = null
                                    vm.saveProfile(p.copy(archived = true))
                                })
                            } else {
                                DropdownMenuItem({ Text("Unarchive") }, { menuFor = null; vm.saveProfile(p.copy(archived = false)) })
                                DropdownMenuItem({ Text("Delete permanently", color = MaterialTheme.colorScheme.error) }, { menuFor = null; deleting = p.id })
                            }
                        }
                    }
                }) { if (!p.archived) { vm.switchProfile(p.id); nav.back() } else editing = p.id } }
            }
        }
    }

    if (adding) ProfileDialog(state, "New profile", null, state.profiles.size, onDismiss = { adding = false }) { name, currency, color ->
        vm.addProfile(name, currency, color); adding = false; nav.back()
    }
    state.profiles.find { it.id == editing }?.let { p ->
        ProfileDialog(state, "Edit profile", p, p.color, onDismiss = { editing = null }) { name, currency, color ->
            vm.saveProfile(p.copy(name = name, homeCurrency = currency, color = color)); editing = null
        }
    }
    state.profiles.find { it.id == deleting }?.let { p ->
        val count = state.entriesOf(p.id).size
        ConfirmDialog(
            "Delete ${p.name}?",
            "This permanently deletes the profile and its $count ${if (count == 1) "entry" else "entries"}, people, categories and edit history. " +
                "It cannot be undone. Back up first if you might need it.",
            "Delete", { vm.deleteProfile(p.id) }, { deleting = null },
        )
    }
}

@Composable
private fun ProfileDialog(
    state: UiState, title: String, existing: Profile?, startColor: Int,
    onDismiss: () -> Unit = {}, onSave: (String, String, Int) -> Unit,
) {
    var name by remember { mutableStateOf(existing?.name.orEmpty()) }
    var currency by remember { mutableStateOf(existing?.homeCurrency ?: state.profile?.homeCurrency ?: Prefs.defaultCurrency()) }
    var color by remember { mutableIntStateOf(startColor.mod(ACCENTS.size)) }
    var picking by remember { mutableStateOf(false) }
    // Changing the main currency would re-value every saved entry, so it is fixed once entries exist.
    val currencyLocked = existing != null && state.entriesOf(existing.id).isNotEmpty()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                OutlinedTextField(
                    name, { name = it.take(30) }, label = { Text("Name") }, placeholder = { Text("Business") }, singleLine = true,
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
                    modifier = Modifier.fillMaxWidth(),
                )
                if (currencyLocked) {
                    Text(
                        "Main currency: $currency. It is fixed because this profile already has entries.",
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                } else {
                    TapField("Main currency", currency) { picking = true }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    ACCENTS.indices.forEach { i ->
                        Box(
                            Modifier.size(36.dp)
                                .border(2.dp, if (i == color) MaterialTheme.colorScheme.onSurface else Color.Transparent, CircleShape)
                                .padding(4.dp).background(accentColor(i), CircleShape)
                                .clickable(onClickLabel = ACCENTS[i].name) { color = i },
                        )
                    }
                }
            }
        },
        confirmButton = { TextButton(enabled = name.isNotBlank(), onClick = { onSave(name.trim(), currency, color) }) { Text("Save") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
    if (picking) CurrencyDialog(state, { currency = it }, { picking = false })
}
