package com.akkuma.trail.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Savings
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.akkuma.trail.domain.EntryFilter
import com.akkuma.trail.domain.EntryType
import com.akkuma.trail.domain.MemberStatus
import com.akkuma.trail.domain.Pool
import com.akkuma.trail.domain.PoolSummary
import com.akkuma.trail.domain.formatAmount
import com.akkuma.trail.domain.parseAmount
import com.akkuma.trail.domain.plainAmount
import com.akkuma.trail.domain.poolReminder
import com.akkuma.trail.domain.poolUpdate

/** A thin bar showing [part] of [whole]. */
@Composable
fun ProgressLine(part: Long, whole: Long, modifier: Modifier = Modifier, track: Color = MaterialTheme.colorScheme.surfaceVariant, fill: @Composable () -> Modifier = { Modifier.background(heroBrush()) }) {
    val f = if (whole <= 0) (if (part > 0) 1f else 0f) else (part.toFloat() / whole).coerceIn(0f, 1f)
    Box(modifier.fillMaxWidth().height(8.dp).clip(CircleShape).background(track)) {
        if (f > 0f) Box(Modifier.fillMaxWidth(f.coerceAtLeast(0.03f)).fillMaxHeight().clip(CircleShape).then(fill()))
    }
}

/** One collection on Home: name, how much is in, and how many have paid. */
@Composable
private fun PoolCard(state: UiState, summary: PoolSummary, onClick: () -> Unit) {
    Column(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(16.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Filled.Savings, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(20.dp))
            Spacer(Modifier.width(10.dp))
            Text(summary.pool.name, Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
            MoneyText(formatAmount(summary.collected), MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold), moneyIn())
        }
        Spacer(Modifier.height(10.dp))
        ProgressLine(summary.collected, summary.target)
        Spacer(Modifier.height(8.dp))
        Text(
            "${summary.paidCount} of ${summary.members.size} paid · ${state.home} ${formatAmount(summary.target)} expected",
            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

/** Home's collections: every open one, and a way to start one. */
fun LazyListScope.poolsSection(state: UiState, vm: MainViewModel, nav: Nav, onNew: () -> Unit) {
    val open = state.pools.filter { !it.closed }
    item(key = "pools-title") {
        Row(Modifier.fillMaxWidth().padding(end = 16.dp), verticalAlignment = Alignment.CenterVertically) {
            SectionTitle("Collections", Modifier.weight(1f))
            if (state.pools.size > open.size) TextButton(onClick = { nav.go("pools") }) { Text("All") }
            TextButton(onClick = onNew) { Text("New") }
        }
    }
    if (open.isEmpty()) {
        item(key = "pools-empty") {
            Block {
                Row(Modifier.fillMaxWidth().clickable(onClick = onNew).padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Savings, null, tint = MaterialTheme.colorScheme.primary)
                    Spacer(Modifier.width(14.dp))
                    Column(Modifier.weight(1f)) {
                        Text("Collect money from a group", style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium)
                        Text(
                            "For a trip, a gift or a party: set each person's share and tick off who has paid.",
                            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
    }
    itemsIndexed(open, key = { _, p -> "pool${p.id}" }) { i, pool ->
        GroupItem(i, open.size, dividerInset = 16) { PoolCard(state, state.poolSummary(pool)) { nav.go("pool/${pool.id}") } }
    }
}

/** Every collection, open and closed. */
@Composable
fun PoolsScreen(state: UiState, vm: MainViewModel, nav: Nav) {
    var adding by remember { mutableStateOf(false) }
    SubScreen(
        "Collections", nav::back,
        floatingActionButton = {
            ExtendedFloatingActionButton(onClick = { adding = true }, icon = { Icon(Icons.Filled.Add, null) }, text = { Text("New collection") })
        },
    ) { padding ->
        val ordered = state.pools.sortedBy { it.closed }
        LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(bottom = 104.dp)) {
            if (ordered.isEmpty()) item { EmptyHint("No collections yet.") }
            itemsIndexed(ordered, key = { _, p -> p.id }) { i, pool ->
                GroupItem(i, ordered.size, dividerInset = 16) {
                    Box { PoolCard(state, state.poolSummary(pool)) { nav.go("pool/${pool.id}") } }
                    if (pool.closed) Text(
                        "Closed", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(start = 46.dp, bottom = 12.dp),
                    )
                }
            }
        }
    }
    if (adding) NewPoolDialog(state, vm, nav) { adding = false }
}

/** Starting a collection: what it is for, each person's share, and who is in it. */
@Composable
fun NewPoolDialog(state: UiState, vm: MainViewModel, nav: Nav, onDismiss: () -> Unit) {
    var name by remember { mutableStateOf("") }
    var shareText by remember { mutableStateOf("") }
    val chosen = remember { mutableStateListOf<Long>() }
    val newNames = remember { mutableStateListOf<String>() }
    var picking by remember { mutableStateOf(false) }
    val share = parseAmount(shareText)
    val count = chosen.size + newNames.size

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("New collection") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                OutlinedTextField(
                    name, { name = it.take(40) }, label = { Text("What is it for?") }, placeholder = { Text("Ella trip") },
                    singleLine = true, keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    shareText, { shareText = it.filter { c -> c.isDigit() || c == '.' || c == ',' }.take(16) },
                    label = { Text("Each person pays (${state.home})") }, singleLine = true,
                    isError = shareText.isNotEmpty() && share == null,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    modifier = Modifier.fillMaxWidth(),
                )
                TapField("People", if (count == 0) "" else "$count ${if (count == 1) "person" else "people"}") { picking = true }
                if (share != null && count > 0) {
                    Text(
                        "Expected in total: ${state.home} ${formatAmount(share * count)}",
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        },
        confirmButton = {
            TextButton(enabled = name.isNotBlank() && share != null, onClick = {
                vm.addPool(name, share!!, chosen.toList(), newNames.toList()) { nav.go("pool/$it") }
                onDismiss()
            }) { Text("Create") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
    if (picking) PeopleSelectDialog(state, emptySet(), chosen, newNames) { picking = false }
}

/** Ticking several people at once, with a box for adding someone new. */
@Composable
fun PeopleSelectDialog(
    state: UiState,
    exclude: Set<Long>,
    chosen: MutableList<Long>,
    newNames: MutableList<String>,
    onDismiss: () -> Unit,
) {
    var typed by remember { mutableStateOf("") }
    val people = state.people.filter { !it.archived && it.id !in exclude }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Who is in it?") },
        text = {
            Column {
                OutlinedTextField(
                    typed, { typed = it.take(40) }, label = { Text("New person") }, singleLine = true,
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
                    trailingIcon = {
                        TextButton(enabled = typed.isNotBlank(), onClick = { newNames += typed.trim(); typed = "" }) { Text("Add") }
                    },
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(8.dp))
                LazyColumn(Modifier.heightIn(max = 340.dp)) {
                    items(newNames.toList()) { n ->
                        CheckLine(n, true) { newNames.remove(n) }
                    }
                    items(people, key = { it.id }) { p ->
                        CheckLine(p.name, p.id in chosen) { if (p.id in chosen) chosen.remove(p.id) else chosen += p.id }
                    }
                    if (people.isEmpty() && newNames.isEmpty()) item {
                        Text("Type a name above and tap Add.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("Done") } },
    )
}

@Composable
private fun CheckLine(text: String, checked: Boolean, onToggle: () -> Unit) {
    Row(Modifier.fillMaxWidth().clickable(onClick = onToggle).padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Checkbox(checked, { onToggle() })
        Text(text, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

/** A collection: how much is in, each person's share and what they have paid, and everything recorded in it. */
@Composable
fun PoolScreen(state: UiState, vm: MainViewModel, nav: Nav, id: Long) {
    val pool = state.pools.find { it.id == id }
    if (pool == null) {
        SubScreen("Collection", nav::back) { }
        return
    }
    val context = LocalContext.current
    val summary = state.poolSummary(pool)
    val entries = state.live.filter { it.poolId == id }.sortedWith(compareByDescending<com.akkuma.trail.domain.Entry> { it.date }.thenByDescending { it.id })
    var menu by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf(false) }
    var adding by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }
    var memberFor by remember { mutableStateOf<MemberStatus?>(null) }
    var shareFor by remember { mutableStateOf<MemberStatus?>(null) }

    SubScreen(
        pool.name, nav::back,
        actions = {
            IconButton(onClick = { shareText(context, poolUpdate(summary, state.personNames, state.home), "Share update") }) {
                Icon(Icons.Filled.Share, "Share update")
            }
            IconButton(onClick = { menu = true }) { Icon(Icons.Filled.MoreVert, "More") }
            DropdownMenu(menu, { menu = false }) {
                DropdownMenuItem({ Text("Edit name and share") }, { menu = false; editing = true })
                DropdownMenuItem({ Text("Add people") }, { menu = false; adding = true })
                if (pool.closed) DropdownMenuItem({ Text("Reopen") }, { menu = false; vm.savePool(pool.copy(closed = false)) })
                if (entries.isEmpty()) DropdownMenuItem({ Text("Delete", color = MaterialTheme.colorScheme.error) }, { menu = false; confirmDelete = true })
            }
        },
    ) { padding ->
        LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(bottom = 32.dp)) {
            item { PoolHero(state, summary) }
            item {
                Row(Modifier.padding(horizontal = 16.dp, vertical = 12.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Button(
                        enabled = !pool.closed,
                        onClick = { nav.newEntry(Prefill(type = EntryType.COLLECTED, poolId = id)) },
                        modifier = Modifier.weight(1f).height(48.dp),
                    ) { Text("Record payment", fontWeight = FontWeight.SemiBold) }
                    OutlinedButton(
                        enabled = !pool.closed,
                        onClick = { nav.newEntry(Prefill(type = EntryType.EXPENSE, poolId = id)) },
                        modifier = Modifier.weight(1f).height(48.dp),
                    ) { Text("Spend from it") }
                }
            }
            item {
                Block(Modifier.padding(bottom = 4.dp)) {
                    Row(
                        Modifier.fillMaxWidth().clickable { nav.go("settle/$id") }.padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(
                                if (pool.closed) "Settlement" else "Event over? Finish and settle",
                                style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium,
                            )
                            Text(
                                if (pool.closed) "Summary, fair split and who gets money back"
                                else "See the summary, split the costs fairly and close it",
                                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
            item { SectionTitle("People") }
            if (summary.members.isEmpty()) item { Block { EmptyHint("Nobody in it yet. Use ⋮ › Add people.") } }
            itemsIndexed(summary.members, key = { _, m -> "m${m.personId}" }) { i, m ->
                GroupItem(i, summary.members.size) { MemberRow(state, m) { memberFor = m } }
            }
            if (entries.isNotEmpty()) entryDays(state, entries) { nav.go("entry/${it.id}") }
        }
    }

    memberFor?.let { m ->
        MemberSheet(state, summary, m, vm, nav, onShare = { shareFor = m }) { memberFor = null }
    }
    shareFor?.let { m ->
        AmountDialog("Their share", state.home, m.share, onDismiss = { shareFor = null }) { new ->
            state.membersOf(id).find { it.personId == m.personId }?.let { vm.savePoolMember(it.copy(share = new)) }
        }
    }
    if (editing) PoolEditDialog(state, pool, vm) { editing = false }
    if (adding) {
        val chosen = remember { mutableStateListOf<Long>() }
        val newNames = remember { mutableStateListOf<String>() }
        PeopleSelectDialog(state, state.membersOf(id).map { it.personId }.toSet(), chosen, newNames) {
            vm.addPoolMembers(pool, chosen.toList(), newNames.toList())
            adding = false
        }
    }
    if (confirmDelete) ConfirmDialog(
        "Delete ${pool.name}?", "It has no payments, so nothing else changes.", "Delete",
        { vm.deletePool(id) { nav.back() } }, { confirmDelete = false },
    )
}

@Composable
private fun PoolHero(state: UiState, s: PoolSummary) {
    val on = Color.White
    Column(
        Modifier.padding(horizontal = 16.dp).fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(heroBrush())
            .border(1.dp, on.copy(alpha = 0.22f), RoundedCornerShape(28.dp)).padding(24.dp),
    ) {
        Text("Collected", style = MaterialTheme.typography.labelLarge, color = on.copy(alpha = 0.8f))
        Spacer(Modifier.height(4.dp))
        MoneyText(formatAmount(s.collected), MaterialTheme.typography.displaySmall.copy(fontWeight = FontWeight.SemiBold), on, currency = state.home)
        Text("of ${formatAmount(s.target)} expected", style = MaterialTheme.typography.bodyMedium, color = on.copy(alpha = 0.8f))
        Spacer(Modifier.height(14.dp))
        ProgressLine(s.collected, s.target, track = on.copy(alpha = 0.2f), fill = { Modifier.background(on) })
        Spacer(Modifier.height(16.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            HeroFigure("Paid", "${s.paidCount} of ${s.members.size}", Modifier.weight(1f))
            HeroFigure("Spent", formatAmount(s.spent), Modifier.weight(1f))
            HeroFigure("In hand", formatAmount(s.inHand), Modifier.weight(1f))
        }
    }
}

@Composable
private fun HeroFigure(label: String, value: String, modifier: Modifier) {
    val on = Color.White
    Column(modifier.clip(RoundedCornerShape(16.dp)).background(on.copy(alpha = 0.14f)).padding(horizontal = 12.dp, vertical = 10.dp)) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = on.copy(alpha = 0.8f))
        Text(value, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold, color = on, maxLines = 1)
    }
}

@Composable
private fun MemberRow(state: UiState, m: MemberStatus, onClick: () -> Unit) {
    val name = state.personNames[m.personId] ?: "Unknown"
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Initial(name)
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f)) {
            Text(name, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(
                "Paid ${formatAmount(m.paid)} of ${formatAmount(m.share)}",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        when {
            m.extra > 0 -> StatusPill("+${formatAmount(m.extra)} extra", moneyIn())
            m.done -> StatusPill("Paid", moneyIn(), check = true)
            else -> StatusPill("${formatAmount(m.left)} to pay", moneyOut())
        }
    }
}

@Composable
private fun StatusPill(text: String, color: Color, check: Boolean = false) {
    Row(
        Modifier.clip(CircleShape).background(color.copy(alpha = 0.14f)).padding(horizontal = 10.dp, vertical = 5.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (check) {
            Icon(Icons.Filled.Check, null, tint = color, modifier = Modifier.size(14.dp))
            Spacer(Modifier.width(4.dp))
        }
        Text(text, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold, color = color)
    }
}

/** What can be done for one member: record their payment, remind them, change or remove their share. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun MemberSheet(
    state: UiState, summary: PoolSummary, m: MemberStatus, vm: MainViewModel, nav: Nav,
    onShare: () -> Unit, onDismiss: () -> Unit,
) {
    val context = LocalContext.current
    val name = state.personNames[m.personId] ?: "Unknown"
    val member = state.membersOf(summary.pool.id).find { it.personId == m.personId }
    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(Modifier.padding(bottom = 24.dp)) {
            Text(name, style = MaterialTheme.typography.titleMedium, modifier = Modifier.padding(horizontal = 24.dp))
            Text(
                "Paid ${state.home} ${formatAmount(m.paid)} of ${formatAmount(m.share)}",
                style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(horizontal = 24.dp).padding(bottom = 8.dp),
            )
            if (!summary.pool.closed) SheetAction("Record a payment from $name") {
                onDismiss()
                nav.newEntry(Prefill(type = EntryType.COLLECTED, personId = m.personId, poolId = summary.pool.id, amount = m.left.takeIf { it > 0 }))
            }
            if (!m.done) SheetAction("Send $name a reminder") {
                onDismiss()
                shareText(context, poolReminder(summary, m, name, state.home), "Send reminder")
            }
            if (member != null) SheetAction("Change their share") { onDismiss(); onShare() }
            SheetAction("Show their payments") { onDismiss(); nav.history(EntryFilter(personId = m.personId, types = setOf(EntryType.COLLECTED))) }
            if (member != null && m.paid == 0L) SheetAction("Remove from ${summary.pool.name}", MaterialTheme.colorScheme.error) {
                onDismiss(); vm.removePoolMember(member.id)
            }
        }
    }
}

@Composable
private fun SheetAction(text: String, color: Color = MaterialTheme.colorScheme.onSurface, onClick: () -> Unit) {
    Text(text, color = color, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 24.dp, vertical = 14.dp))
}

/** Asks for an amount in [currency]. */
@Composable
private fun AmountDialog(title: String, currency: String, start: Long, onDismiss: () -> Unit, onSave: (Long) -> Unit) {
    var text by remember { mutableStateOf(plainAmount(start)) }
    val amount = parseAmount(text)
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            OutlinedTextField(
                text, { text = it.filter { c -> c.isDigit() || c == '.' || c == ',' }.take(16) }, label = { Text("Amount ($currency)") },
                singleLine = true, isError = amount == null, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            )
        },
        confirmButton = { TextButton(enabled = amount != null, onClick = { onSave(amount!!); onDismiss() }) { Text("Save") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

@Composable
private fun PoolEditDialog(state: UiState, pool: Pool, vm: MainViewModel, onDismiss: () -> Unit) {
    var name by remember { mutableStateOf(pool.name) }
    var shareText by remember { mutableStateOf(plainAmount(pool.share)) }
    val share = parseAmount(shareText)
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Edit collection") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                OutlinedTextField(name, { name = it.take(40) }, label = { Text("Name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(
                    shareText, { shareText = it.filter { c -> c.isDigit() || c == '.' || c == ',' }.take(16) },
                    label = { Text("Each person pays (${state.home})") }, singleLine = true, isError = share == null,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), modifier = Modifier.fillMaxWidth(),
                )
                Text(
                    "People given their own amount keep it.",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        },
        confirmButton = {
            TextButton(enabled = name.isNotBlank() && share != null, onClick = { vm.savePool(pool.copy(name = name.trim(), share = share!!)); onDismiss() }) { Text("Save") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}
