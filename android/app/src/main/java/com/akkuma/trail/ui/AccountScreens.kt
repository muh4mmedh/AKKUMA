package com.akkuma.trail.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CreditCard
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Payments
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material.icons.filled.Wallet
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.akkuma.trail.domain.Account
import com.akkuma.trail.domain.AccountKind
import com.akkuma.trail.domain.EntryFilter
import com.akkuma.trail.domain.EntryType
import com.akkuma.trail.domain.accountRunning
import com.akkuma.trail.domain.formatAmount
import com.akkuma.trail.domain.guessKind
import com.akkuma.trail.domain.plainAmount

fun AccountKind.icon(): ImageVector = when (this) {
    AccountKind.CASH -> Icons.Filled.Payments
    AccountKind.BANK -> Icons.Filled.AccountBalance
    AccountKind.CARD -> Icons.Filled.CreditCard
    AccountKind.OTHER -> Icons.Filled.Wallet
}

@Composable
private fun KindBadge(kind: AccountKind, size: Int = 40) {
    Box(Modifier.size(size.dp).background(MaterialTheme.colorScheme.primary.copy(alpha = 0.16f), CircleShape), contentAlignment = Alignment.Center) {
        Icon(kind.icon(), null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size((size / 2).dp))
    }
}

/** Home's row of accounts: each one's balance, swipeable, with a way to add or manage them. */
fun LazyListScope.accountsStrip(state: UiState, nav: Nav, onAdd: () -> Unit) {
    val open = state.accounts.filter { !it.archived }
    item(key = "accounts-title") {
        Row(Modifier.fillMaxWidth().padding(end = 16.dp), verticalAlignment = Alignment.CenterVertically) {
            SectionTitle("Accounts", Modifier.weight(1f))
            if (state.accounts.isNotEmpty()) TextButton(onClick = { nav.go("accounts") }) { Text("Manage") }
            TextButton(onClick = onAdd) { Text("Add") }
        }
    }
    item(key = "accounts-row") {
        if (open.isEmpty()) {
            Block {
                Row(Modifier.fillMaxWidth().clickable(onClick = onAdd).padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                    KindBadge(AccountKind.BANK)
                    Spacer(Modifier.width(14.dp))
                    Column(Modifier.weight(1f)) {
                        Text("Add your accounts", style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium)
                        Text(
                            "Cash in hand, each bank account, a card: see what is in each one.",
                            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        } else {
            Row(
                Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                open.forEach { a -> AccountTile(state, a) { nav.go("account/${a.id}") } }
                if (state.unassigned != 0L) UnassignedTile(state) { nav.go("accounts") }
            }
        }
    }
}

@Composable
private fun AccountTile(state: UiState, a: Account, onClick: () -> Unit) {
    val bal = state.accountBalances[a.id] ?: 0L
    Column(Modifier.width(164.dp).glass(RoundedCornerShape(20.dp)).clickable(onClick = onClick).padding(14.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(a.kind.icon(), null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text(a.name, style = MaterialTheme.typography.labelLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Spacer(Modifier.height(10.dp))
        MoneyText(
            formatAmount(bal), MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
            if (bal < 0) moneyOut() else MaterialTheme.colorScheme.onSurface,
        )
    }
}

@Composable
private fun UnassignedTile(state: UiState, onClick: () -> Unit) {
    Column(Modifier.width(164.dp).glass(RoundedCornerShape(20.dp)).clickable(onClick = onClick).padding(14.dp)) {
        Text("No account", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.height(10.dp))
        MoneyText(formatAmount(state.unassigned), MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold), MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** Every account with its balance; where accounts are added, renamed, archived and deleted. */
@Composable
fun AccountsScreen(state: UiState, vm: MainViewModel, nav: Nav) {
    var adding by remember { mutableStateOf(false) }
    var moving by remember { mutableStateOf(false) }
    SubScreen(
        "Accounts", nav::back,
        floatingActionButton = {
            ExtendedFloatingActionButton(onClick = { adding = true }, icon = { Icon(Icons.Filled.Add, null) }, text = { Text("Add account") })
        },
    ) { padding ->
        val ordered = state.accounts.sortedBy { it.archived }
        LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(bottom = 104.dp)) {
            item {
                Block {
                    Column(Modifier.padding(20.dp)) {
                        Text("All your money", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        MoneyText(formatAmount(state.total), MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.SemiBold), MaterialTheme.colorScheme.onSurface, currency = state.home)
                        Text(
                            "Accounts are kept in ${state.home}. Amounts in other currencies count at the rate saved with each entry.",
                            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
            item { SectionTitle("Accounts") }
            if (ordered.isEmpty()) item { EmptyHint("No accounts yet. Add cash in hand and each bank account you use.") }
            itemsIndexed(ordered, key = { _, a -> a.id }) { i, a ->
                GroupItem(i, ordered.size) {
                    Row(
                        Modifier.fillMaxWidth().clickable { nav.go("account/${a.id}") }.padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        KindBadge(a.kind)
                        Spacer(Modifier.width(14.dp))
                        Column(Modifier.weight(1f)) {
                            Text(a.name + if (a.archived) " (archived)" else "", style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(a.kind.label, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        MoneyText(formatAmount(state.accountBalances[a.id] ?: 0L), MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold), MaterialTheme.colorScheme.onSurface)
                    }
                }
            }
            val unassignedCount = state.live.count { it.accountId == null && !it.type.isTransfer }
            if (unassignedCount > 0) item {
                Block(Modifier.padding(top = 16.dp)) {
                    Column(Modifier.padding(16.dp)) {
                        Text("No account: ${state.home} ${formatAmount(state.unassigned)}", style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium)
                        Text(
                            "$unassignedCount ${if (unassignedCount == 1) "entry has" else "entries have"} no account, from before accounts were set up. " +
                                "Move them all into one, or open any entry and choose its account.",
                            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        if (state.accounts.any { !it.archived }) {
                            TextButton(onClick = { moving = true }, contentPadding = PaddingValues(0.dp)) { Text("Move all into an account") }
                        }
                    }
                }
            }
        }
    }
    if (adding) AccountDialog(state, vm, null) { adding = false }
    if (moving) PickerDialog("Move into", state.accounts.filter { !it.archived }, { it.name }, { vm.moveUnassigned(it.id) }, { moving = false })
}

/** One account: its balance, everything in and out of it with the balance after each, and a transfer button. */
@Composable
fun AccountScreen(state: UiState, vm: MainViewModel, nav: Nav, id: Long) {
    val a = state.accounts.find { it.id == id }
    if (a == null) {
        SubScreen("Account", nav::back) { }
        return
    }
    val entries = EntryFilter(accountId = id).apply(state.live, state.personNames, state.categoryNames)
    val running = accountRunning(a, state.live)
    var menu by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf(false) }
    val bal = state.accountBalances[id] ?: 0L

    SubScreen(
        a.name, nav::back,
        actions = {
            IconButton(onClick = { menu = true }) { Icon(Icons.Filled.MoreVert, "More") }
            DropdownMenu(menu, { menu = false }) {
                DropdownMenuItem({ Text("Edit or correct balance") }, { menu = false; editing = true })
                DropdownMenuItem({ Text(if (a.archived) "Unarchive" else "Archive") }, { menu = false; vm.saveAccount(a.copy(archived = !a.archived)) })
                if (entries.isEmpty()) DropdownMenuItem({ Text("Delete", color = MaterialTheme.colorScheme.error) }, { menu = false; deleting = true })
            }
        },
    ) { padding ->
        LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(bottom = 32.dp)) {
            item {
                Block {
                    Column(Modifier.padding(20.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            KindBadge(a.kind, 32)
                            Spacer(Modifier.width(10.dp))
                            Text("Balance", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Spacer(Modifier.height(6.dp))
                        MoneyText(formatAmount(bal), MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.SemiBold), if (bal < 0) moneyOut() else MaterialTheme.colorScheme.onSurface, currency = state.home)
                        Text(
                            "Started at ${formatAmount(a.opening)}",
                            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        Spacer(Modifier.height(14.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Button(
                                enabled = state.accounts.count { !it.archived } >= 2,
                                onClick = { nav.newEntry(Prefill(type = EntryType.TRANSFER, accountId = id)) },
                                modifier = Modifier.weight(1f).height(48.dp),
                            ) {
                                Icon(Icons.Filled.SwapHoriz, null, Modifier.size(18.dp)); Spacer(Modifier.width(6.dp)); Text("Transfer")
                            }
                            OutlinedButton(onClick = { nav.newEntry(Prefill(accountId = id)) }, modifier = Modifier.weight(1f).height(48.dp)) {
                                Text("Add entry")
                            }
                        }
                    }
                }
            }
            if (entries.isEmpty()) item { EmptyHint("Nothing recorded in ${a.name} yet.") }
            entryDays(state, entries, trailing = { e -> running[e.id]?.let { "Bal ${formatAmount(it)}" } }) { nav.go("entry/${it.id}") }
        }
    }
    if (editing) AccountDialog(state, vm, a) { editing = false }
    if (deleting) ConfirmDialog("Delete ${a.name}?", "It has no entries, so nothing else changes.", "Delete", { vm.deleteAccount(id) { nav.back() } }, { deleting = false })
}

/** Adding an account (name, kind, what is in it now), or editing one, including correcting its balance. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AccountDialog(state: UiState, vm: MainViewModel, existing: Account?, onDismiss: () -> Unit) {
    var name by remember { mutableStateOf(existing?.name.orEmpty()) }
    var kind by remember { mutableStateOf(existing?.kind) }
    val current = existing?.let { state.accountBalances[it.id] } ?: 0L
    var balanceText by remember { mutableStateOf(if (existing == null) "" else plainAmount(current)) }
    val chosenKind = kind ?: guessKind(name)
    // A balance may be zero or negative (an overdrawn account, a card), so it is parsed here, not with parseAmount.
    val clean = balanceText.replace(",", "").trim()
    val balance = if (clean.isEmpty()) 0L else clean.toBigDecimalOrNull()?.takeIf { it.scale() <= 2 }?.movePointRight(2)?.toLong()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (existing == null) "Add account" else "Edit account") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                OutlinedTextField(
                    name, { name = it.take(30) }, label = { Text("Name") }, placeholder = { Text("Cash in hand, BOC savings") },
                    singleLine = true, keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
                    modifier = Modifier.fillMaxWidth(),
                )
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    AccountKind.entries.forEach { k ->
                        FilterChip(chosenKind == k, { kind = k }, label = { Text(k.label) }, leadingIcon = { Icon(k.icon(), null, Modifier.size(16.dp)) })
                    }
                }
                OutlinedTextField(
                    balanceText, { balanceText = it.filter { c -> c.isDigit() || c == '.' || c == ',' || c == '-' }.take(16) },
                    label = { Text("In it right now (${state.home})") }, singleLine = true, isError = balance == null,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    supportingText = {
                        Text(if (existing == null) "Count what is there today; entries from now on keep it up to date." else "Changing this corrects the balance without adding an entry.")
                    },
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        },
        confirmButton = {
            TextButton(enabled = name.isNotBlank() && balance != null, onClick = {
                if (existing == null) vm.addAccount(name, chosenKind, balance!!)
                else vm.saveAccount(existing.copy(name = name.trim(), kind = chosenKind), now = balance!!.takeIf { it != current })
                onDismiss()
            }) { Text("Save") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}
