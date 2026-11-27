package com.akkuma.trail.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.CurrencyExchange
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.NorthEast
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.SouthWest
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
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

/** The "approx" flags are set when a total includes money in another currency, valued at today's rate. */
data class Owed(val toMe: Long, val toMeCount: Int, val toMeApprox: Boolean, val byMe: Long, val byMeCount: Int, val byMeApprox: Boolean)

/** What people owe me and what I owe, valued in the home currency. */
fun UiState.owed(): Owed {
    var toMe = 0L; var byMe = 0L; var toMeApprox = false; var byMeApprox = false
    val toMePeople = mutableSetOf<Long>(); val byMePeople = mutableSetOf<Long>()
    personBalances(live).forEach { (person, byCurrency) ->
        byCurrency.forEach { (currency, amount) ->
            val value = toHome(kotlin.math.abs(amount), currency) ?: 0L
            if (amount > 0) {
                toMe += value; toMePeople += person; if (currency != home) toMeApprox = true
            } else {
                byMe += value; byMePeople += person; if (currency != home) byMeApprox = true
            }
        }
    }
    return Owed(toMe, toMePeople.size, toMeApprox, byMe, byMePeople.size, byMeApprox)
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
    var newPool by remember { mutableStateOf(false) }
    var newAccount by remember { mutableStateOf(false) }

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            TopAppBar(
                title = { ProfileSwitch(state) { switching = true } },
                actions = {
                    IconButton(onClick = { nav.go("converter") }) { Icon(Icons.Filled.CurrencyExchange, "Currency converter") }
                    IconButton(onClick = { nav.go("settings") }) { Icon(Icons.Filled.Settings, "Settings") }
                },
                colors = flatBar(),
            )
        },
    ) { padding ->
        LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(top = 4.dp, bottom = 104.dp)) {
            item {
                BalanceHero(
                    state, state.total, totals.moneyIn, totals.moneyOut,
                    onBalance = { nav.history(EntryFilter()) },
                    onIn = { nav.history(EntryFilter(types = setOf(EntryType.INCOME), from = from, to = to)) },
                    onOut = { nav.history(EntryFilter(types = setOf(EntryType.EXPENSE), from = from, to = to)) },
                )
            }
            item {
                Spacer(Modifier.height(12.dp))
                Block {
                    OwedRow("Owed to me", owed.toMeCount, (if (owed.toMeApprox) "≈ " else "") + "${state.home} ${formatAmount(owed.toMe)}", moneyIn()) { nav.go("owed") }
                    HorizontalDivider(Modifier.padding(start = 16.dp), color = MaterialTheme.colorScheme.outlineVariant)
                    OwedRow("I owe", owed.byMeCount, (if (owed.byMeApprox) "≈ " else "") + "${state.home} ${formatAmount(owed.byMe)}", moneyOut()) { nav.tab("people") }
                }
            }
            accountsStrip(state, nav) { newAccount = true }
            poolsSection(state, vm, nav) { newPool = true }
            if (late.isNotEmpty()) {
                item { SectionTitle("Overdue") }
                itemsIndexed(late, key = { _, e -> "late${e.id}" }) { i, e ->
                    GroupItem(i, late.size) { EntryRow(state, e, trailing = "Due ${formatDate(e.dueDate!!)}") { nav.go("entry/${e.id}") } }
                }
            }
            if (recent.isEmpty()) {
                item { SectionTitle("Recent") }
                item { Block { EmptyHint("Nothing recorded yet. Tap + to add your first entry.") } }
            }
            entryDays(state, recent) { nav.go("entry/${it.id}") }
            if (state.live.size > recent.size) item {
                TextButton(onClick = { nav.history(EntryFilter()) }, modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp)) {
                    Text("See all ${state.live.size} entries")
                }
            }
        }
    }
    if (switching) ProfileSheet(state, vm, nav) { switching = false }
    if (newPool) NewPoolDialog(state, vm, nav) { newPool = false }
    if (newAccount) AccountDialog(state, vm, null) { newAccount = false }
}

/** The profile's balance on its accent colour, with this month's money in and out underneath. */
@Composable
private fun BalanceHero(state: UiState, balance: Long, moneyIn: Long, moneyOut: Long, onBalance: () -> Unit, onIn: () -> Unit, onOut: () -> Unit) {
    val on = heroOn()
    Column(
        Modifier.padding(horizontal = 16.dp).fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(heroBrush())
            .border(1.dp, Color.White.copy(alpha = 0.22f), RoundedCornerShape(28.dp)),
    ) {
        Column(Modifier.fillMaxWidth().clickable(onClick = onBalance).padding(start = 24.dp, end = 24.dp, top = 24.dp, bottom = 20.dp)) {
            Text("Balance", style = MaterialTheme.typography.labelLarge, color = on.copy(alpha = 0.8f))
            Spacer(Modifier.height(6.dp))
            MoneyText(formatAmount(balance), MaterialTheme.typography.displaySmall.copy(fontWeight = FontWeight.SemiBold), on, currency = state.home)
        }
        Row(Modifier.padding(start = 12.dp, end = 12.dp, bottom = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            HeroStat("In this month", formatAmount(moneyIn), Icons.Filled.SouthWest, Modifier.weight(1f), onIn)
            HeroStat("Out this month", formatAmount(moneyOut), Icons.Filled.NorthEast, Modifier.weight(1f), onOut)
        }
    }
}

@Composable
private fun heroOn(): Color = Color.White

@Composable
private fun HeroStat(label: String, value: String, icon: ImageVector, modifier: Modifier, onClick: () -> Unit) {
    val on = heroOn()
    Column(
        modifier.clip(RoundedCornerShape(18.dp)).background(on.copy(alpha = 0.14f))
            .border(1.dp, on.copy(alpha = 0.16f), RoundedCornerShape(18.dp)).clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 12.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(icon, null, tint = on.copy(alpha = 0.8f), modifier = Modifier.size(14.dp))
            Spacer(Modifier.width(6.dp))
            Text(label, style = MaterialTheme.typography.labelMedium, color = on.copy(alpha = 0.8f), maxLines = 1)
        }
        Spacer(Modifier.height(4.dp))
        MoneyText(value, MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold), on)
    }
}

/** The active profile's name in the top bar; tapping it opens the switcher. */
@Composable
private fun ProfileSwitch(state: UiState, onClick: () -> Unit) {
    val profile = state.profile ?: return
    Row(
        Modifier.clip(RoundedCornerShape(50)).clickable(onClickLabel = "Switch profile", onClick = onClick).padding(start = 2.dp, end = 6.dp, top = 6.dp, bottom = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        ProfileDot(profile)
        Spacer(Modifier.width(10.dp))
        Text(profile.name, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
        Icon(Icons.Filled.KeyboardArrowDown, "Switch profile", tint = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** A small white tile with a label and a coloured figure; used on Reports. */
@Composable
fun StatCard(label: String, value: String, color: Color, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Column(
        modifier.glass(RoundedCornerShape(20.dp)).clickable(onClick = onClick).padding(16.dp),
    ) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.height(4.dp))
        MoneyText(value, MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.SemiBold), color)
    }
}

@Composable
private fun OwedRow(label: String, count: Int, value: String, color: Color, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(start = 16.dp, end = 8.dp, top = 14.dp, bottom = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(label, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium)
            Text(
                if (count == 0) "Nobody" else if (count == 1) "1 person" else "$count people",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        MoneyText(value, MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold), if (count == 0) MaterialTheme.colorScheme.onSurfaceVariant else color)
        Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
