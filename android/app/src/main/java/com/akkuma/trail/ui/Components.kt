package com.akkuma.trail.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import java.time.format.DateTimeFormatter
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.NorthEast
import androidx.compose.material.icons.filled.SouthWest
import androidx.compose.material.icons.filled.Handshake
import androidx.compose.material.icons.filled.Savings
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material.icons.filled.AttachFile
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
    e.type.isTransfer -> "${accountNames[e.accountId] ?: "?"} → ${accountNames[e.toAccountId] ?: "?"}"
    e.type.needsPool -> "${poolNames[e.poolId] ?: "Collection"} · ${personNames[e.personId] ?: "Unknown"}"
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
        containerColor = Color.Transparent,
        topBar = {
            TopAppBar(
                title = { Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                navigationIcon = {
                    IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back") }
                },
                actions = actions,
                colors = flatBar(),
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
        style = MaterialTheme.typography.labelLarge,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = modifier.padding(start = 28.dp, end = 28.dp, top = 22.dp, bottom = 8.dp),
    )
}

@Composable
fun EmptyHint(text: String) {
    Text(
        text,
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.padding(horizontal = 28.dp, vertical = 20.dp),
    )
}

@Composable
fun TypeBadge(type: EntryType, size: Int = 40) {
    val color = signColor(type.balanceSign)
    Box(
        Modifier.size(size.dp).background(color.copy(alpha = 0.12f), CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            when {
                type.isTransfer -> Icons.Filled.SwapHoriz
                type.needsPool -> Icons.Filled.Savings
                type.needsPerson -> Icons.Filled.Handshake
                type.balanceSign > 0 -> Icons.Filled.SouthWest
                else -> Icons.Filled.NorthEast
            },
            contentDescription = null,
            tint = color,
            modifier = Modifier.size((size / 2).dp),
        )
    }
}

/** A number with its decimals dimmed, optionally led by a small currency code: "LKR 223,530.00". */
@Composable
fun MoneyText(
    text: String,
    style: TextStyle,
    color: Color,
    currency: String? = null,
    modifier: Modifier = Modifier,
) {
    val cut = text.lastIndexOf('.')
    Text(
        buildAnnotatedString {
            if (currency != null) {
                withStyle(SpanStyle(fontSize = style.fontSize * 0.55f, fontWeight = FontWeight.Medium, color = color.copy(alpha = 0.75f))) { append("$currency ") }
            }
            append(if (cut < 0) text else text.substring(0, cut))
            if (cut >= 0) withStyle(SpanStyle(color = color.copy(alpha = 0.72f))) { append(text.substring(cut)) }
        },
        style = style, color = color, maxLines = 1, softWrap = false, modifier = modifier,
    )
}

/** White rounded block that list rows sit in; consecutive rows share one block. */
@Composable
fun GroupItem(index: Int, count: Int, dividerInset: Int = 68, content: @Composable () -> Unit) {
    val r = 20.dp
    val shape = RoundedCornerShape(
        topStart = if (index == 0) r else 0.dp, topEnd = if (index == 0) r else 0.dp,
        bottomStart = if (index == count - 1) r else 0.dp, bottomEnd = if (index == count - 1) r else 0.dp,
    )
    Column(Modifier.padding(horizontal = 16.dp).clip(shape).background(glassFill())) {
        content()
        if (index < count - 1) HorizontalDivider(Modifier.padding(start = dividerInset.dp), color = MaterialTheme.colorScheme.outlineVariant)
    }
}

/** A single white block for content that is not a list. */
@Composable
fun Block(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    Column(
        modifier.padding(horizontal = 16.dp).fillMaxWidth().glass(RoundedCornerShape(20.dp)),
        content = content,
    )
}

/** "Today", "Yesterday", "Fri, 13 Nov" (with the year when it is not this year). */
fun dayLabel(ms: Long, zone: ZoneId = ZoneId.systemDefault()): String {
    val day = Instant.ofEpochMilli(ms).atZone(zone).toLocalDate()
    val today = LocalDate.now(zone)
    return when {
        day == today -> "Today"
        day == today.minusDays(1) -> "Yesterday"
        day.year == today.year -> DateTimeFormatter.ofPattern("EEE, d MMM").format(day)
        else -> DateTimeFormatter.ofPattern("EEE, d MMM yyyy").format(day)
    }
}

/** Entries (already newest first) as day-headed blocks. [trailing] adds a line under each amount. */
fun LazyListScope.entryDays(
    state: UiState,
    entries: List<Entry>,
    trailing: (Entry) -> String? = { null },
    onClick: (Entry) -> Unit,
) {
    val zone = ZoneId.systemDefault()
    entries.groupBy { Instant.ofEpochMilli(it.date).atZone(zone).toLocalDate() }.forEach { (day, list) ->
        item(key = "day$day") { SectionTitle(dayLabel(list.first().date, zone)) }
        itemsIndexed(list, key = { _, e -> e.id }) { i, e ->
            GroupItem(i, list.size) { EntryRow(state, e, trailing = trailing(e), showDate = false) { onClick(e) } }
        }
    }
}

/**
 * One ledger line. [trailing] is an optional extra line under the amount, e.g. a running balance.
 * Under a day header the date is left out ([showDate] false) and the time is shown when there is no note.
 */
@Composable
fun EntryRow(state: UiState, e: Entry, trailing: String? = null, showDate: Boolean = true, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        TypeBadge(e.type)
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    state.title(e), style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium,
                    maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false),
                )
                if (state.photosOf(e.id).isNotEmpty()) {
                    Spacer(Modifier.width(6.dp))
                    Icon(Icons.Filled.AttachFile, "Has photos", Modifier.size(15.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            val time = DateTimeFormatter.ofPattern("HH:mm").format(Instant.ofEpochMilli(e.date).atZone(ZoneId.systemDefault()))
            Text(
                if (showDate) listOf(formatDate(e.date), e.note).filter { it.isNotBlank() }.joinToString(" · ") else e.note.ifBlank { time },
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Spacer(Modifier.width(12.dp))
        Column(horizontalAlignment = Alignment.End) {
            MoneyText(
                signed(e.amount, e.type.balanceSign) + if (e.currency != state.home) " ${e.currency}" else "",
                MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                signColor(e.type.balanceSign),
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
    // Offline with no saved rates: fall back to the phone's own list, minus retired currencies
    // (their names carry year ranges, like "Afghan Afghani (1927-2002)").
    val known = rates.keys.ifEmpty {
        Currency.getAvailableCurrencies().filter { !Regex("""\(\d{4}""").containsMatchIn(it.displayName) }.map { it.currencyCode }.toSet()
    }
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

/** Top bars are clear, so the page gradient runs to the top of the screen. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun flatBar() = TopAppBarDefaults.topAppBarColors(
    containerColor = Color.Transparent,
    scrolledContainerColor = Color.Transparent,
)
