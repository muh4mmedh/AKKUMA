package com.akkuma.trail.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.akkuma.trail.domain.EntryFilter
import com.akkuma.trail.domain.EntryType
import com.akkuma.trail.domain.categoryTotals
import com.akkuma.trail.domain.formatAmount
import com.akkuma.trail.domain.monthTotals
import java.time.YearMonth
import java.time.ZoneId
import java.time.format.DateTimeFormatter

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReportsScreen(state: UiState, nav: Nav) {
    val zone = ZoneId.systemDefault()
    var month by remember { mutableStateOf(YearMonth.now(zone)) }
    val (from, to) = monthRange(month, zone)
    val totals = monthTotals(state.live, month.year, month.monthValue, zone)
    val byCategory = categoryTotals(state.live, month.year, month.monthValue, zone).toList().sortedByDescending { it.second }
    val biggest = byCategory.firstOrNull()?.second ?: 0L
    val inMonth = state.live.filter { it.date in from..to }

    Scaffold(topBar = { TopAppBar(title = { Text("Reports") }) }) { padding ->
        LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(bottom = 96.dp)) {
            item {
                Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = { month = month.minusMonths(1) }) { Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, "Previous month") }
                    Text(
                        month.format(DateTimeFormatter.ofPattern("MMMM yyyy")),
                        style = MaterialTheme.typography.titleMedium, textAlign = TextAlign.Center, modifier = Modifier.weight(1f),
                    )
                    IconButton(onClick = { month = month.plusMonths(1) }) { Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, "Next month") }
                }
            }
            item {
                Row(Modifier.padding(horizontal = 16.dp, vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    StatCard("Income", formatAmount(totals.moneyIn), moneyIn(), Modifier.weight(1f)) {
                        nav.history(EntryFilter(types = setOf(EntryType.INCOME), from = from, to = to))
                    }
                    StatCard("Expenses", formatAmount(totals.moneyOut), moneyOut(), Modifier.weight(1f)) {
                        nav.history(EntryFilter(types = setOf(EntryType.EXPENSE), from = from, to = to))
                    }
                }
            }
            item {
                val net = totals.moneyIn - totals.moneyOut
                Text(
                    (if (net >= 0) "Saved " else "Overspent ") + "${state.home} ${formatAmount(kotlin.math.abs(net))} this month",
                    style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(horizontal = 16.dp),
                )
            }
            item { SectionTitle("Spending by category") }
            if (byCategory.isEmpty()) item { EmptyHint("No expenses this month.") }
            items(byCategory, key = { it.first ?: -1L }) { (categoryId, total) ->
                Column(
                    Modifier.fillMaxWidth().clickable {
                        nav.history(EntryFilter(types = setOf(EntryType.EXPENSE), categoryId = categoryId, from = from, to = to))
                    }.padding(horizontal = 16.dp, vertical = 10.dp),
                ) {
                    Row {
                        Text(state.categoryNames[categoryId] ?: "No category", Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
                        Text(formatAmount(total), style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium)
                    }
                    Spacer(Modifier.height(6.dp))
                    LinearProgressIndicator(
                        progress = { if (biggest == 0L) 0f else total.toFloat() / biggest },
                        modifier = Modifier.fillMaxWidth().height(6.dp),
                        drawStopIndicator = {},
                    )
                }
            }
            item { SectionTitle("Lending") }
            items(listOf(EntryType.LENT, EntryType.GOT_BACK, EntryType.BORROWED, EntryType.PAID_BACK), key = { it.name }) { type ->
                val total = inMonth.filter { it.type == type }.sumOf { it.homeAmount }
                Row(
                    Modifier.fillMaxWidth().clickable { nav.history(EntryFilter(types = setOf(type), from = from, to = to)) }
                        .padding(horizontal = 16.dp, vertical = 10.dp),
                ) {
                    Text(type.label, Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
                    Text(formatAmount(total), style = MaterialTheme.typography.bodyLarge, color = signColor(if (total == 0L) 0 else type.balanceSign))
                }
            }
        }
    }
}
