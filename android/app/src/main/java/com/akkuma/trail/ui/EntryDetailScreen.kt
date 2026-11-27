package com.akkuma.trail.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.RestoreFromTrash
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.akkuma.trail.domain.ChangeLog
import com.akkuma.trail.domain.fieldChanges
import com.akkuma.trail.domain.formatAmount
import com.akkuma.trail.domain.formatDate
import com.akkuma.trail.domain.formatDateTime
import com.akkuma.trail.domain.formatRate

@Composable
fun EntryDetailScreen(state: UiState, vm: MainViewModel, nav: Nav, id: Long) {
    val e = state.entries.find { it.id == id }
    if (e == null) {
        SubScreen("Entry", nav::back) { padding -> Box(Modifier.padding(padding)) { if (state.loaded) EmptyHint("This entry no longer exists.") } }
        return
    }
    val changes by remember(id) { vm.changes(id) }.collectAsStateWithLifecycle(emptyList())
    var confirmDelete by remember { mutableStateOf(false) }
    var viewing by remember { mutableStateOf<java.io.File?>(null) }
    val deleted = e.deletedAt != null

    SubScreen(
        if (deleted) "Deleted entry" else "Entry", nav::back,
        actions = {
            if (deleted) {
                IconButton(onClick = { vm.restore(id) }) { Icon(Icons.Filled.RestoreFromTrash, "Restore") }
            } else {
                IconButton(onClick = { nav.go("form/$id") }) { Icon(Icons.Filled.Edit, "Edit") }
                IconButton(onClick = { confirmDelete = true }) { Icon(Icons.Filled.Delete, "Delete") }
            }
        },
    ) { padding ->
        Column(Modifier.fillMaxSize().padding(padding).verticalScroll(rememberScrollState())) {
            Column(Modifier.fillMaxWidth().padding(top = 8.dp, bottom = 20.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                TypeBadge(e.type, 56)
                Spacer(Modifier.height(12.dp))
                Text(state.title(e), style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(2.dp))
                MoneyText(
                    signed(e.amount, e.type.balanceSign), MaterialTheme.typography.displaySmall.copy(fontWeight = FontWeight.SemiBold),
                    signColor(e.type.balanceSign), currency = e.currency,
                )
                if (e.currency != state.home) {
                    Text(
                        "${state.home} ${formatAmount(e.homeAmount)} at ${formatRate(e.rate)}",
                        style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
            if (deleted) {
                Text(
                    "In Trash since ${formatDateTime(e.deletedAt!!)}. It is not counted in any total.",
                    style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error,
                    modifier = Modifier.padding(horizontal = 28.dp).padding(bottom = 12.dp),
                )
            }
            Block {
                Spacer(Modifier.height(6.dp))
                DetailLine("Type", e.type.label)
                DetailLine("Date", formatDateTime(e.date))
                if (e.type.hasCategory) DetailLine("Category", state.categoryNames[e.categoryId] ?: "None")
                if (e.type.needsPerson) {
                    DetailLine("Person", state.personNames[e.personId] ?: "Unknown", onClick = e.personId?.let { { nav.go("person/$it") } })
                }
                if (e.type.isTransfer) {
                    DetailLine("From", state.accountNames[e.accountId] ?: "?", onClick = e.accountId?.let { { nav.go("account/$it") } })
                    DetailLine("To", state.accountNames[e.toAccountId] ?: "?", onClick = e.toAccountId?.let { { nav.go("account/$it") } })
                } else if (e.accountId != null) {
                    DetailLine("Account", state.accountNames[e.accountId] ?: "Removed", onClick = { nav.go("account/${e.accountId}") })
                }
                e.poolId?.let { pid -> DetailLine("Collection", state.poolNames[pid] ?: "Removed", onClick = { nav.go("pool/$pid") }) }
                e.dueDate?.let { DetailLine("Due", formatDate(it)) }
                if (e.currency != state.home) DetailLine("Rate", "1 ${e.currency} = ${formatRate(e.rate)} ${state.home}")
                if (e.paidVia.isNotBlank()) DetailLine("Paid via", e.paidVia)
                if (e.note.isNotBlank()) DetailLine("Note", e.note)
                Spacer(Modifier.height(6.dp))
            }

            val photos = state.photosOf(id)
            if (photos.isNotEmpty()) {
                SectionTitle("Receipts and photos")
                Box(Modifier.padding(horizontal = 16.dp)) {
                    PhotoStrip(photos.map { vm.images.file(it.file) }, onOpen = { viewing = it })
                }
            }

            SectionTitle("Edit history")
            Block {
                Spacer(Modifier.height(6.dp))
                changes.forEach { ChangeRow(it, state) }
                Spacer(Modifier.height(6.dp))
            }
            Spacer(Modifier.height(24.dp))
        }
    }

    viewing?.let { PhotoViewer(it) { viewing = null } }
    if (confirmDelete) ConfirmDialog(
        "Delete this entry?", "It moves to Trash and stops counting in your totals. You can restore it from Settings.",
        "Delete", { vm.delete(id); nav.back() }, { confirmDelete = false },
    )
}

@Composable
private fun DetailLine(label: String, value: String, onClick: (() -> Unit)? = null) {
    Row(
        Modifier.fillMaxWidth().then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
            .padding(horizontal = 16.dp, vertical = 10.dp),
    ) {
        Text(label, Modifier.width(96.dp), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(
            value, style = MaterialTheme.typography.bodyMedium,
            color = if (onClick != null) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
        )
    }
}

@Composable
private fun ChangeRow(log: ChangeLog, state: UiState) {
    Column(Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) {
        Text(
            when (log.action) {
                "CREATE" -> "Created"
                "EDIT" -> "Edited"
                "DELETE" -> "Moved to Trash"
                "RESTORE" -> "Restored from Trash"
                "ATTACH" -> "Photo added"
                "DETACH" -> "Photo removed"
                else -> log.action
            } + " · " + formatDateTime(log.at),
            style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium,
        )
        fieldChanges(log, state.personNames, state.categoryNames, state.poolNames, state.accountNames).forEach {
            Text(
                "${it.field}: ${it.old} → ${it.new}",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}
