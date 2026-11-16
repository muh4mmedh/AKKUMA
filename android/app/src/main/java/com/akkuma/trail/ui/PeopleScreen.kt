package com.akkuma.trail.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.background
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.Alignment
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.akkuma.trail.domain.Entry
import com.akkuma.trail.domain.EntryFilter
import com.akkuma.trail.domain.EntryType
import com.akkuma.trail.domain.formatAmount
import com.akkuma.trail.domain.personBalances
import kotlin.math.abs

/** "Owes you USD 60.00" / "You owe LKR 500.00", one per currency, with the colour to show it in. */
@Composable
fun balanceLines(byCurrency: Map<String, Long>?): List<Pair<String, Color>> =
    byCurrency.orEmpty().toSortedMap().map { (currency, amount) ->
        (if (amount > 0) "Owes you" else "You owe") + " $currency ${formatAmount(abs(amount))}" to
            if (amount > 0) moneyIn() else moneyOut()
    }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PeopleScreen(state: UiState, vm: MainViewModel, nav: Nav) {
    val balances = personBalances(state.live)
    var adding by remember { mutableStateOf(false) }
    // Anyone with money outstanding first, then the rest by name; archived people only if they still owe.
    val people = state.people.filter { !it.archived || it.id in balances }
        .sortedWith(compareBy({ it.id !in balances }, { it.name.lowercase() }))

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            TopAppBar(
                title = { Text("People", fontWeight = FontWeight.SemiBold) },
                actions = { IconButton(onClick = { adding = true }) { Icon(Icons.Filled.PersonAdd, "Add person") } },
                colors = flatBar(),
            )
        },
    ) { padding ->
        LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(top = 4.dp, bottom = 104.dp)) {
            if (people.isEmpty()) item { EmptyHint("No people yet. Add someone here, or pick Lent or Borrowed when adding an entry.") }
            itemsIndexed(people, key = { _, p -> p.id }) { i, person ->
                GroupItem(i, people.size) {
                    Row(
                        Modifier.fillMaxWidth().clickable { nav.go("person/${person.id}") }.padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Initial(person.name)
                        Spacer(Modifier.width(14.dp))
                        Text(person.name, Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Column(horizontalAlignment = Alignment.End) {
                            val lines = balanceLines(balances[person.id])
                            if (lines.isEmpty()) Text("Settled", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            lines.forEach { (text, color) -> Text(text, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium, color = color) }
                        }
                    }
                }
            }
        }
    }
    if (adding) NameDialog("Add person", onSave = { vm.addPerson(it) }, onDismiss = { adding = false })
}

/** A person's initial in a neutral circle. */
@Composable
fun Initial(name: String) {
    Box(Modifier.size(40.dp).background(MaterialTheme.colorScheme.surfaceVariant, CircleShape), contentAlignment = Alignment.Center) {
        Text(name.trim().take(1).uppercase(), fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** entryId -> what the person owes me in that entry's currency right after it. */
fun personRunning(entries: List<Entry>): Map<Long, Long> {
    val totals = mutableMapOf<String, Long>()
    return entries.sortedWith(compareBy({ it.date }, { it.id })).associate { e ->
        val total = (totals[e.currency] ?: 0L) + e.amount * e.type.personSign
        totals[e.currency] = total
        e.id to total
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun PersonScreen(state: UiState, vm: MainViewModel, nav: Nav, id: Long) {
    val person = state.people.find { it.id == id }
    if (person == null) {
        SubScreen("Person", nav::back) { }
        return
    }
    val entries = EntryFilter(personId = id).apply(state.live, state.personNames, state.categoryNames)
    val running = personRunning(entries)
    val lines = balanceLines(personBalances(state.live)[id])
    var menu by remember { mutableStateOf(false) }
    var renaming by remember { mutableStateOf(false) }

    SubScreen(
        person.name + if (person.archived) " (archived)" else "", nav::back,
        actions = {
            IconButton(onClick = { menu = true }) { Icon(Icons.Filled.MoreVert, "More") }
            DropdownMenu(menu, { menu = false }) {
                DropdownMenuItem({ Text("Rename") }, { menu = false; renaming = true })
                DropdownMenuItem({ Text(if (person.archived) "Unarchive" else "Archive") }, {
                    menu = false
                    vm.savePerson(person.copy(archived = !person.archived))
                })
                DropdownMenuItem({ Text("Show in History") }, { menu = false; nav.history(EntryFilter(personId = id)) })
            }
        },
    ) { padding ->
        LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(bottom = 24.dp)) {
            item {
                Block {
                    Column(Modifier.padding(20.dp)) {
                        Text("Balance with ${person.name}", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Spacer(Modifier.height(6.dp))
                        if (lines.isEmpty()) Text("All settled", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.SemiBold)
                        lines.forEach { (text, color) ->
                            Text(text, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.SemiBold, color = color)
                        }
                    }
                }
            }
            item {
                FlowRow(Modifier.padding(horizontal = 16.dp).padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(
                        EntryType.LENT to "Lend", EntryType.GOT_BACK to "Got back",
                        EntryType.BORROWED to "Borrow", EntryType.PAID_BACK to "Pay back",
                    ).forEach { (type, label) ->
                        AssistChip(onClick = { nav.newEntry(Prefill(type = type, personId = id)) }, label = { Text(label) })
                    }
                }
            }
            if (entries.isEmpty()) item { EmptyHint("Nothing recorded with ${person.name} yet.") }
            entryDays(state, entries, trailing = { e ->
                val total = running[e.id] ?: 0L
                when {
                    total > 0 -> "Owes ${formatAmount(total)} ${e.currency}"
                    total < 0 -> "You owe ${formatAmount(-total)} ${e.currency}"
                    else -> "Settled"
                }
            }) { nav.go("entry/${it.id}") }
        }
    }
    if (renaming) NameDialog("Rename", person.name, { vm.savePerson(person.copy(name = it)) }, { renaming = false })
}
