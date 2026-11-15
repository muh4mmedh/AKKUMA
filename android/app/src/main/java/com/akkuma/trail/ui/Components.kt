package com.akkuma.trail.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.ArrowDownward
import androidx.compose.material.icons.filled.ArrowUpward
import androidx.compose.material.icons.filled.Handshake
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.akkuma.trail.domain.Entry
import com.akkuma.trail.domain.EntryType
import com.akkuma.trail.domain.formatAmount
import com.akkuma.trail.domain.formatDate
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZoneOffset
import java.util.Currency

@Composable
fun signColor(sign: Int): Color = when {
    sign > 0 -> moneyIn()
    sign < 0 -> moneyOut()
    else -> MaterialTheme.colorScheme.onSurface
}

fun signed(amount: Long, sign: Int): String = (if (sign > 0) "+" else if (sign < 0) "-" else "") + formatAmount(amount)

/** "Food", "Lent · Ravi": what an entry is, in one line. */
fun UiState.title(e: Entry): String = when {
    e.type.needsPerson -> "${e.type.label} · ${personNames[e.personId] ?: "Unknown"}"
    else -> categoryNames[e.categoryId] ?: e.type.label
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SubScreen(
    title: String,
    onBack: () -> Unit,
    actions: @Composable RowScope.() -> Unit = {},
    floatingActionButton: @Composable () -> Unit = {},
    content: @Composable (PaddingValues) -> Unit,
) {
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                navigationIcon = {
                    IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back") }
                },
                actions = actions,
            )
        },
        floatingActionButton = floatingActionButton,
        content = content,
    )
}

@Composable
fun SectionTitle(text: String, modifier: Modifier = Modifier) {
    Text(
        text,
        style = MaterialTheme.typography.titleSmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = modifier.padding(start = 16.dp, end = 16.dp, top = 20.dp, bottom = 8.dp),
    )
}

@Composable
fun EmptyHint(text: String) {
    Text(
        text,
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.padding(horizontal = 16.dp, vertical = 24.dp),
    )
}

@Composable
fun TypeBadge(type: EntryType) {
    val color = signColor(type.balanceSign)
    Box(
        Modifier.size(40.dp).background(color.copy(alpha = 0.14f), CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            when {
                type.needsPerson -> Icons.Filled.Handshake
                type.balanceSign > 0 -> Icons.Filled.ArrowDownward
                else -> Icons.Filled.ArrowUpward
            },
            contentDescription = null,
            tint = color,
            modifier = Modifier.size(20.dp),
        )
    }
}

/** One ledger line. [trailing] is an optional extra line under the amount, e.g. a running balance. */
@Composable
fun EntryRow(state: UiState, e: Entry, trailing: String? = null, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        TypeBadge(e.type)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(state.title(e), style = MaterialTheme.typography.bodyLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(
                listOf(formatDate(e.date), e.note).filter { it.isNotBlank() }.joinToString(" · "),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Spacer(Modifier.width(12.dp))
        Column(horizontalAlignment = Alignment.End) {
            Text(
                signed(e.amount, e.type.balanceSign) + if (e.currency != state.home) " ${e.currency}" else "",
                style = MaterialTheme.typography.bodyLarge,
                fontWeight = FontWeight.Medium,
                color = signColor(e.type.balanceSign),
            )
            val sub = listOfNotNull(
                if (e.currency != state.home) "${state.home} ${formatAmount(e.homeAmount)}" else null,
                trailing,
            )
            sub.forEach {
                Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
fun ConfirmDialog(title: String, text: String, confirm: String, onConfirm: () -> Unit, onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = { Text(text) },
        confirmButton = { TextButton(onClick = { onConfirm(); onDismiss() }) { Text(confirm) } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

@Composable
fun NameDialog(title: String, initial: String = "", onSave: (String) -> Unit, onDismiss: () -> Unit) {
    var name by remember { mutableStateOf(initial) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            OutlinedTextField(
                name, { name = it.take(40) }, label = { Text("Name") }, singleLine = true,
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
            )
        },
        confirmButton = {
            TextButton(enabled = name.isNotBlank(), onClick = { onSave(name.trim()); onDismiss() }) { Text("Save") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

/** Pick one of [options]; [onAdd] (if given) offers typing a new one instead. */
@Composable
fun <T> PickerDialog(
    title: String,
    options: List<T>,
    label: (T) -> String,
    onPick: (T) -> Unit,
    onDismiss: () -> Unit,
    addLabel: String? = null,
    onAdd: ((String) -> Unit)? = null,
    noneLabel: String? = null,
    onNone: (() -> Unit)? = null,
) {
    var newName by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            Column {
                if (onAdd != null) {
                    OutlinedTextField(
                        newName, { newName = it.take(40) }, label = { Text(addLabel ?: "New") }, singleLine = true,
                        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
                        trailingIcon = {
                            TextButton(enabled = newName.isNotBlank(), onClick = { onAdd(newName.trim()); onDismiss() }) {
                                Text("Add")
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Spacer(Modifier.height(8.dp))
                }
                LazyColumn(Modifier.heightIn(max = 360.dp)) {
                    if (onNone != null) item {
                        PickerLine(noneLabel ?: "None") { onNone(); onDismiss() }
                    }
                    items(options) { option -> PickerLine(label(option)) { onPick(option); onDismiss() } }
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

@Composable
private fun PickerLine(text: String, onClick: () -> Unit) {
    Text(text, Modifier.fillMaxWidth().clickable(onClick = onClick).padding(vertical = 14.dp, horizontal = 4.dp))
}

/** Home currency and USD first, then every currency we have a rate for (or know of when offline). */
fun UiState.currencyCodes(): List<String> {
    val known = rates.keys.ifEmpty { Currency.getAvailableCurrencies().map { it.currencyCode }.toSet() }
    return (listOf(home, "USD", "LKR") + known.sorted()).distinct()
}

@Composable
fun CurrencyDialog(state: UiState, onPick: (String) -> Unit, onDismiss: () -> Unit) {
    var query by remember { mutableStateOf("") }
    val codes = state.currencyCodes().filter { code ->
        query.isBlank() || code.contains(query.trim(), ignoreCase = true) ||
            runCatching { Currency.getInstance(code).displayName }.getOrDefault("").contains(query.trim(), ignoreCase = true)
    }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Currency") },
        text = {
            Column {
                OutlinedTextField(query, { query = it }, label = { Text("Search") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                LazyColumn(Modifier.height(320.dp)) {
                    items(codes) { code ->
                        val name = runCatching { Currency.getInstance(code).displayName }.getOrDefault("")
                        PickerLine(if (name.isBlank() || name == code) code else "$code · $name") { onPick(code); onDismiss() }
                    }
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DateDialog(initial: Long?, onPick: (LocalDate) -> Unit, onDismiss: () -> Unit) {
    // The picker works in UTC midnights; convert the local date in and out.
    val zone = ZoneId.systemDefault()
    val startDate = Instant.ofEpochMilli(initial ?: System.currentTimeMillis()).atZone(zone).toLocalDate()
    val picker = rememberDatePickerState(startDate.atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli())
    DatePickerDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            TextButton(onClick = {
                picker.selectedDateMillis?.let { onPick(Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate()) }
                onDismiss()
            }) { Text("OK") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    ) { DatePicker(picker) }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TimeDialog(initial: LocalTime, onPick: (LocalTime) -> Unit, onDismiss: () -> Unit) {
    val picker = rememberTimePickerState(initial.hour, initial.minute, is24Hour = true)
    AlertDialog(
        onDismissRequest = onDismiss,
        text = { TimePicker(picker) },
        confirmButton = {
            TextButton(onClick = { onPick(LocalTime.of(picker.hour, picker.minute)); onDismiss() }) { Text("OK") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

/** A read-only field that opens something when tapped (pickers, dates). */
@Composable
fun TapField(label: String, value: String, modifier: Modifier = Modifier, onClear: (() -> Unit)? = null, onClick: () -> Unit) {
    Box(modifier) {
        OutlinedTextField(
            value, {}, label = { Text(label) }, readOnly = true, singleLine = true,
            trailingIcon = if (onClear != null && value.isNotEmpty()) {
                { TextButton(onClick = onClear) { Text("Clear") } }
            } else null,
            modifier = Modifier.fillMaxWidth(),
        )
        // The text field swallows taps, so a transparent layer on top takes them instead.
        Box(
            Modifier.matchParentSize()
                .padding(end = if (onClear != null && value.isNotEmpty()) 72.dp else 0.dp)
                .clickable(onClick = onClick),
        )
    }
}
