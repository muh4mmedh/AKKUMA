package com.akkuma.trail.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.akkuma.trail.domain.Entry
import com.akkuma.trail.domain.EntryType
import com.akkuma.trail.domain.convert
import com.akkuma.trail.domain.formatAmount
import com.akkuma.trail.domain.formatDate
import com.akkuma.trail.domain.formatRate
import com.akkuma.trail.domain.parseAmount
import com.akkuma.trail.domain.plainAmount
import com.akkuma.trail.domain.rateFor
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

/**
 * A rate being edited. [exact] holds the untouched number (from an existing entry or the
 * rates table) so that opening and saving without typing never changes it by rounding.
 * While [auto] is true the field follows the latest downloaded rate; typing turns that off.
 */
class RateInput(exact: Double?, auto: Boolean) {
    var exact by mutableStateOf(exact)
        private set
    var text by mutableStateOf(exact?.let(::formatRate).orEmpty())
        private set
    var auto by mutableStateOf(auto)

    val value: Double? get() = exact ?: text.toDoubleOrNull()?.takeIf { it > 0 && it.isFinite() }

    fun type(newText: String) {
        text = newText.filter { it.isDigit() || it == '.' }.take(16)
        exact = null
        auto = false
    }

    fun set(rate: Double?, auto: Boolean = this.auto) {
        exact = rate
        text = rate?.let(::formatRate).orEmpty()
        this.auto = auto
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun EntryFormScreen(state: UiState, vm: MainViewModel, nav: Nav, id: Long) {
    val existing = state.entries.find { it.id == id }
    if (!state.loaded || (id != 0L && existing == null)) {
        SubScreen("Entry", nav::back) { }
        return
    }
    val prefill = remember { if (id == 0L) vm.prefill else Prefill() }
    val zone = ZoneId.systemDefault()

    var type by remember { mutableStateOf(existing?.type ?: prefill.type) }
    var amountText by remember { mutableStateOf((existing?.amount ?: prefill.amount)?.let(::plainAmount).orEmpty()) }
    var currency by remember { mutableStateOf(existing?.currency ?: prefill.currency ?: state.home) }
    val rate = remember {
        RateInput(existing?.rate ?: prefill.rate ?: state.rateToHome(currency), auto = existing == null && prefill.rate == null)
    }
    var date by remember { mutableLongStateOf(existing?.date ?: System.currentTimeMillis()) }
    var categoryId by remember { mutableStateOf(existing?.categoryId) }
    var personId by remember { mutableStateOf(existing?.personId ?: prefill.personId) }
    var poolId by remember { mutableStateOf(existing?.poolId ?: prefill.poolId) }
    var accountId by remember { mutableStateOf(existing?.accountId ?: prefill.accountId ?: state.lastAccount) }
    var toAccountId by remember { mutableStateOf(existing?.toAccountId) }
    val openAccounts = state.accounts.filter { !it.archived || it.id == accountId || it.id == toAccountId }
    var newPerson by remember { mutableStateOf<String?>(null) }
    var dueDate by remember { mutableStateOf(existing?.dueDate) }
    var paidVia by remember { mutableStateOf(existing?.paidVia.orEmpty()) }
    var note by remember { mutableStateOf(existing?.note.orEmpty()) }
    var dialog by remember { mutableStateOf("") }
    var saving by remember { mutableStateOf(false) }
    // Photo changes are kept here and only applied when the entry is saved.
    val addedPhotos = remember { mutableStateListOf<String>() }
    val removedPhotos = remember { mutableStateListOf<Long>() }
    val keptPhotos = state.photosOf(id).filter { it.id !in removedPhotos }
    val picker = rememberPhotoPicker(vm) { addedPhotos += it }
    var viewing by remember { mutableStateOf<java.io.File?>(null) }
    var currencyChosen by remember { mutableStateOf(existing != null || prefill.currency != null) }

    // A repayment defaults to the currency that is actually owed, so "got back 60" from someone
    // who owes USD 60 settles it instead of opening a second balance in the main currency.
    LaunchedEffect(type, personId) {
        val owedIn = state.owedCurrency(personId, type)
        if (!currencyChosen && owedIn != null && owedIn != currency) {
            currency = owedIn
            rate.set(state.rateToHome(owedIn), auto = true)
        }
    }

    val foreign = currency != state.home
    val amount = parseAmount(amountText)
    val homeAmount = when {
        amount == null -> null
        !foreign -> amount
        else -> rate.value?.let { convert(amount, it) }
    }
    val personOk = !type.needsPerson || personId != null || newPerson != null
    val poolOk = !type.needsPool || poolId != null
    val transferOk = !type.isTransfer || (accountId != null && toAccountId != null && accountId != toAccountId)
    val canSave = amount != null && homeAmount != null && personOk && poolOk && transferOk && !saving
    // Only collections still open are offered, plus the one this entry is already in.
    val pools = state.pools.filter { !it.closed || it.id == poolId }

    SubScreen(if (id == 0L) "New entry" else "Edit entry", nav::back) { padding ->
        Column(
            Modifier.fillMaxSize().padding(padding).imePadding().verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                EntryType.entries.forEach { t ->
                    FilterChip(selected = type == t, onClick = { type = t }, label = { Text(t.label) })
                }
            }
            Text(
                when (type) {
                    EntryType.INCOME -> "Money you received."
                    EntryType.EXPENSE -> "Money you spent."
                    EntryType.LENT -> "Money you gave someone, to be paid back."
                    EntryType.GOT_BACK -> "Someone paying back what you lent them."
                    EntryType.BORROWED -> "Money someone gave you, that you will pay back."
                    EntryType.PAID_BACK -> "You paying back what you borrowed."
                    EntryType.COLLECTED -> "Someone paying their share into a collection, like a trip fund. Nobody owes it back."
                    EntryType.REFUNDED -> "Money you gave back to someone out of a collection, like their part of what was left over."
                    EntryType.TRANSFER -> "Moving your own money between accounts, like taking cash out of the bank. Your total stays the same."
                },
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )

            Row(verticalAlignment = Alignment.Top, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                TapField("Currency", currency, Modifier.width(112.dp)) { dialog = "currency" }
                OutlinedTextField(
                    amountText, { amountText = it.filter { c -> c.isDigit() || c == '.' || c == ',' }.take(18) },
                    label = { Text("Amount") }, singleLine = true,
                    isError = amountText.isNotEmpty() && amount == null,
                    supportingText = if (amountText.isNotEmpty() && amount == null) {
                        { Text("Enter an amount above zero, like 1250.50") }
                    } else null,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    modifier = Modifier.weight(1f),
                )
            }

            if (foreign) {
                OutlinedTextField(
                    rate.text, rate::type,
                    label = { Text("Rate: 1 $currency in ${state.home}") }, singleLine = true,
                    isError = rate.value == null,
                    supportingText = {
                        Text(
                            when {
                                rate.value == null -> "No saved rate for $currency. Type one, or go online and tap refresh."
                                homeAmount != null -> "= ${state.home} ${formatAmount(homeAmount)}"
                                else -> "You can type the exact rate you got."
                            },
                        )
                    },
                    trailingIcon = {
                        IconButton(onClick = { rate.auto = true; vm.refreshRates() }) { Icon(Icons.Filled.Refresh, "Get latest rate") }
                    },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    modifier = Modifier.fillMaxWidth(),
                )
                // Follow the latest downloaded rate until the user types their own.
                val latest = rateFor(state.rates, currency, state.home)
                LaunchedEffect(state.ratesAt, currency, rate.auto) {
                    if (rate.auto && latest != null) rate.set(latest)
                }
            }

            if (type.isTransfer) {
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    TapField("From", state.accountNames[accountId].orEmpty(), Modifier.weight(1f)) { dialog = "account" }
                    TapField("To", state.accountNames[toAccountId].orEmpty(), Modifier.weight(1f)) { dialog = "toAccount" }
                }
            } else {
                TapField(
                    if (type.balanceSign > 0) "Into account" else "From account",
                    state.accountNames[accountId] ?: if (state.accounts.isEmpty()) "" else "No account",
                    onClear = if (accountId != null) ({ accountId = null }) else null,
                ) { dialog = "account" }
            }
            if (type.needsPool) {
                TapField("Collection", state.poolNames[poolId].orEmpty()) { dialog = "pool" }
            }
            if (type.needsPerson) {
                TapField("Person", newPerson ?: state.personNames[personId].orEmpty()) { dialog = "person" }
            }
            if (type == EntryType.EXPENSE && pools.isNotEmpty()) {
                TapField("Paid from a collection (optional)", state.poolNames[poolId].orEmpty(), onClear = { poolId = null }) { dialog = "pool" }
            }
            if (type.hasCategory) {
                TapField("Category", state.categoryNames[categoryId].orEmpty(), onClear = { categoryId = null }) { dialog = "category" }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                TapField("Date", formatDate(date), Modifier.weight(1f)) { dialog = "date" }
                TapField(
                    "Time", DateTimeFormatter.ofPattern("HH:mm").format(Instant.ofEpochMilli(date).atZone(zone)),
                    Modifier.width(112.dp),
                ) { dialog = "time" }
            }
            if (type.hasDueDate) {
                TapField("Due date (optional)", dueDate?.let { formatDate(it) }.orEmpty(), onClear = { dueDate = null }) { dialog = "due" }
            }
            // Accounts replace the old free-text "Paid via"; it stays for entries that already have one.
            if (state.accounts.isEmpty() || paidVia.isNotBlank()) OutlinedTextField(
                paidVia, { paidVia = it.take(30) }, label = { Text("Paid via (optional)") },
                placeholder = { Text("Cash, bank, card") }, singleLine = true, modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                note, { note = it.take(200) }, label = { Text("Note (optional)") },
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                modifier = Modifier.fillMaxWidth(),
            )
            Text("Receipts and photos", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
            PhotoStrip(
                files = keptPhotos.map { vm.images.file(it.file) } + addedPhotos.map { vm.images.file(it) },
                onOpen = { viewing = it },
                onRemove = { i ->
                    if (i < keptPhotos.size) removedPhotos += keptPhotos[i].id else addedPhotos.removeAt(i - keptPhotos.size)
                },
                picker = picker,
            )
            Button(
                enabled = canSave,
                onClick = {
                    saving = true
                    val entry = Entry(
                        id = id, type = type, amount = amount!!, currency = currency,
                        rate = if (foreign) rate.value!! else 1.0, homeAmount = homeAmount!!, date = date,
                        categoryId = categoryId.takeIf { type.hasCategory },
                        personId = personId.takeIf { type.needsPerson },
                        dueDate = dueDate.takeIf { type.hasDueDate },
                        poolId = poolId.takeIf { type.needsPool || type == EntryType.EXPENSE },
                        accountId = accountId,
                        toAccountId = toAccountId.takeIf { type.isTransfer },
                        paidVia = paidVia.trim(), note = note.trim(), deletedAt = existing?.deletedAt,
                        profileId = existing?.profileId ?: state.profile!!.id,
                    )
                    vm.save(entry, newPerson.takeIf { type.needsPerson }, addedPhotos.toList(), removedPhotos.toList()) { nav.back() }
                },
                modifier = Modifier.fillMaxWidth().height(52.dp),
            ) { Text(if (id == 0L) "Save" else "Save changes", fontWeight = FontWeight.SemiBold) }
            if (type.isTransfer && !transferOk) {
                Text(
                    if (state.accounts.size < 2) "Add at least two accounts (Settings › Accounts) to move money between them."
                    else "Choose two different accounts.",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            } else if (type.needsPool && !poolOk) {
                Text(
                    if (pools.isEmpty()) "Start a collection from Home first, then record payments into it." else "Choose the collection.",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            } else if (type.needsPerson && !personOk) {
                Text("Choose who this is with.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }

    val local = Instant.ofEpochMilli(date).atZone(zone)
    viewing?.let { PhotoViewer(it) { viewing = null } }
    when (dialog) {
        "currency" -> CurrencyDialog(state, {
            currencyChosen = true
            currency = it
            if (it == existing?.currency) rate.set(existing.rate, auto = false) else rate.set(state.rateToHome(it), auto = true)
        }, { dialog = "" })
        "person" -> PickerDialog(
            "Person", state.people.filter { !it.archived || it.id == personId }, { it.name },
            onPick = { personId = it.id; newPerson = null }, onDismiss = { dialog = "" },
            addLabel = "New person", onAdd = { newPerson = it; personId = null },
        )
        "account", "toAccount" -> PickerDialog(
            if (dialog == "account" && type.isTransfer) "From account" else if (dialog == "toAccount") "To account" else "Account",
            openAccounts.filter { !it.archived }, { it.name },
            onPick = { if (dialog == "toAccount") toAccountId = it.id else accountId = it.id }, onDismiss = { dialog = "" },
            addLabel = "New account",
            onAdd = { name ->
                val which = dialog
                vm.addAccount(name, com.akkuma.trail.domain.guessKind(name), 0) { if (which == "toAccount") toAccountId = it else accountId = it }
            },
        )
        "pool" -> PickerDialog("Collection", pools, { it.name }, onPick = { poolId = it.id }, onDismiss = { dialog = "" })
        "category" -> PickerDialog(
            "Category", state.categories.filter { !it.archived || it.id == categoryId }, { it.name },
            onPick = { categoryId = it.id }, onDismiss = { dialog = "" },
            addLabel = "New category", onAdd = { name -> vm.addCategory(name) { categoryId = it } },
        )
        "date" -> DateDialog(date, { date = it.atTime(local.toLocalTime()).atZone(zone).toInstant().toEpochMilli() }, { dialog = "" })
        "time" -> TimeDialog(local.toLocalTime(), { date = local.toLocalDate().atTime(it).atZone(zone).toInstant().toEpochMilli() }, { dialog = "" })
        "due" -> DateDialog(dueDate, { dueDate = it.atTime(23, 59).atZone(zone).toInstant().toEpochMilli() }, { dialog = "" })
    }
}
