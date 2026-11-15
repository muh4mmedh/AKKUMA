package com.akkuma.trail.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material.icons.filled.CurrencyExchange
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.akkuma.trail.domain.EntryFilter
import com.akkuma.trail.domain.EntryType
import com.akkuma.trail.domain.balance
import com.akkuma.trail.domain.formatAmount
import com.akkuma.trail.domain.formatDate
import com.akkuma.trail.domain.monthTotals
import com.akkuma.trail.domain.overdue
import com.akkuma.trail.domain.personBalances
import java.time.YearMonth
import java.time.ZoneId

/** First and last millisecond of a month in the phone's time zone. */
fun monthRange(month: YearMonth, zone: ZoneId = ZoneId.systemDefault()): Pair<Long, Long> =
    month.atDay(1).atStartOfDay(zone).toInstant().toEpochMilli() to
        month.plusMonths(1).atDay(1).atStartOfDay(zone).toInstant().toEpochMilli() - 1

/** What people owe me and what I owe, valued in the home currency. */
data class Owed(val toMe: Long, val toMeCount: Int, val byMe: Long, val byMeCount: Int, val approximate: Boolean)

fun UiState.owed(): Owed {
    var toMe = 0L; var byMe = 0L; var approx = false
    val toMePeople = mutableSetOf<Long>(); val byMePeople = mutableSetOf<Long>()
    personBalances(live).forEach { (person, byCurrency) ->
        byCurrency.forEach { (currency, amount) ->
            if (currency != home) approx = true
            val value = toHome(kotlin.math.abs(amount), currency) ?: 0L
            if (amount > 0) { toMe += value; toMePeople += person } else { byMe += value; byMePeople += person }
        }
    }
    return Owed(toMe, toMePeople.size, byMe, byMePeople.size, approx)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(state: UiState, vm: MainViewModel, nav: Nav) {
    val zone = ZoneId.systemDefault()
    val month = YearMonth.now(zone)
    val (from, to) = monthRange(month, zone)
    val totals = monthTotals(state.live, month.year, month.monthValue, zone)
    val owed = state.owed()
    val late = overdue(state.live, System.currentTimeMillis())
    val recent = EntryFilter().apply(state.live, state.personNames, state.categoryNames).take(8)
    var switching by remember { mutableStateOf(false) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { ProfileSwitch(state) { switching = true } },
                actions = {
                    IconButton(onClick = { nav.go("converter") }) { Icon(Icons.Filled.CurrencyExchange, "Currency converter") }
                    IconButton(onClick = { nav.go("settings") }) { Icon(Icons.Filled.Settings, "Settings") }
                },
            )
        },
    ) { padding ->
        LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(bottom = 96.dp)) {
            item {
                Card(
                    onClick = { nav.history(EntryFilter()) },
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp),
                ) {
                    Column(Modifier.padding(20.dp)) {
                        Text("Balance", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onPrimaryContainer)
                        Spacer(Modifier.height(4.dp))
                        Text(
                            "${state.home} ${formatAmount(balance(state.live))}",
                            style = MaterialTheme.typography.headlineMedium,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.onPrimaryContainer,
                        )
                    }
                }
            }
            item {
                Row(Modifier.padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    StatCard("In this month", formatAmount(totals.moneyIn), moneyIn(), Modifier.weight(1f)) {
                        nav.history(EntryFilter(types = setOf(EntryType.INCOME), from = from, to = to))
                    }
                    StatCard("Out this month", formatAmount(totals.moneyOut), moneyOut(), Modifier.weight(1f)) {
                        nav.history(EntryFilter(types = setOf(EntryType.EXPENSE), from = from, to = to))
                    }
                }
            }
            item {
                val prefix = if (owed.approximate) "≈ " else ""
                OutlinedCard(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp)) {
                    OwedRow("Owed to me", owed.toMeCount, prefix + "${state.home} ${formatAmount(owed.toMe)}", moneyIn()) { nav.tab("people") }
                    HorizontalDivider()
                    OwedRow("I owe", owed.byMeCount, prefix + "${state.home} ${formatAmount(owed.byMe)}", moneyOut()) { nav.tab("people") }
                }
            }
            if (late.isNotEmpty()) {
                item { SectionTitle("Overdue") }
                items(late, key = { "late${it.id}" }) { e ->
                    EntryRow(state, e, trailing = "Due ${formatDate(e.dueDate!!)}") { nav.go("entry/${e.id}") }
                }
            }
            item { SectionTitle("Recent") }
            if (recent.isEmpty()) item { EmptyHint("Nothing recorded yet. Tap + to add your first entry.") }
            items(recent, key = { it.id }) { e -> EntryRow(state, e) { nav.go("entry/${e.id}") } }
            if (state.live.size > recent.size) item {
                TextButton(onClick = { nav.history(EntryFilter()) }, modifier = Modifier.padding(horizontal = 8.dp)) {
                    Text("See all ${state.live.size} entries")
                }
            }
        }
    }
    if (switching) ProfileSheet(state, vm, nav) { switching = false }
}

/** The active profile's name in the top bar; tapping it opens the switcher. */
@Composable
private fun ProfileSwitch(state: UiState, onClick: () -> Unit) {
    val profile = state.profile ?: return
    Row(
        Modifier.clip(RoundedCornerShape(50)).clickable(onClick = onClick).padding(start = 4.dp, end = 4.dp, top = 6.dp, bottom = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        ProfileDot(profile.color, profile.name)
        Spacer(Modifier.width(10.dp))
        Text(profile.name, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Icon(Icons.Filled.ArrowDropDown, "Switch profile")
    }
}

@Composable
fun StatCard(label: String, value: String, color: Color, modifier: Modifier = Modifier, onClick: () -> Unit) {
    OutlinedCard(onClick = onClick, modifier = modifier) {
        Column(Modifier.padding(16.dp)) {
            Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(4.dp))
            Text(value, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold, color = color, maxLines = 1)
        }
    }
}

@Composable
private fun OwedRow(label: String, count: Int, value: String, color: Color, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(start = 16.dp, end = 8.dp, top = 14.dp, bottom = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(label, style = MaterialTheme.typography.bodyLarge)
            Text(
                if (count == 0) "Nobody" else if (count == 1) "1 person" else "$count people",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        Text(value, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium, color = color)
        Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
