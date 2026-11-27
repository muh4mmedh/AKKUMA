package com.akkuma.trail.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.background
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.draw.clip
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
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

    Scaffold(containerColor = Color.Transparent, topBar = { TopAppBar(title = { Text("Reports", fontWeight = FontWeight.SemiBold) }, colors = flatBar()) }) { padding ->
        LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(bottom = 104.dp)) {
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
                    modifier = Modifier.padding(horizontal = 28.dp),
                )
            }
            item { SectionTitle("Spending by category") }
            if (byCategory.isEmpty()) item { Block { EmptyHint("No expenses this month.") } }
            itemsIndexed(byCategory, key = { _, it -> it.first ?: -1L }) { i, (categoryId, total) ->
                GroupItem(i, byCategory.size, dividerInset = 16) {
                    Column(
                        Modifier.fillMaxWidth().clickable {
                            nav.history(EntryFilter(types = setOf(EntryType.EXPENSE), categoryId = categoryId, from = from, to = to))
                        }.padding(horizontal = 16.dp, vertical = 14.dp),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(state.categoryNames[categoryId] ?: "No category", Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium)
                            Text(
                                "${if (totals.moneyOut == 0L) 0 else total * 100 / totals.moneyOut}%",
                                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            Spacer(Modifier.width(12.dp))
                            MoneyText(formatAmount(total), MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold), MaterialTheme.colorScheme.onSurface)
                        }
                        Spacer(Modifier.height(10.dp))
                        Box(Modifier.fillMaxWidth().height(6.dp).clip(CircleShape).background(MaterialTheme.colorScheme.surfaceVariant)) {
                            Box(
                                Modifier.fillMaxWidth(if (biggest == 0L) 0f else (total.toFloat() / biggest).coerceIn(0.02f, 1f))
                                    .fillMaxHeight().clip(CircleShape).background(heroBrush()),
                            )
                        }
                    }
                }
            }
            item { SectionTitle("Lending and collections") }
            val fromPools = inMonth.filter { it.type == EntryType.EXPENSE && it.poolId != null }.sumOf { it.homeAmount }
            val lending = listOf(EntryType.LENT, EntryType.GOT_BACK, EntryType.BORROWED, EntryType.PAID_BACK, EntryType.COLLECTED, EntryType.REFUNDED)
            if (fromPools > 0) item(key = "from-pools") {
                Text(
                    "${state.home} ${formatAmount(fromPools)} spent from collections is not counted in Expenses.",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(horizontal = 28.dp).padding(bottom = 8.dp),
                )
            }
            itemsIndexed(lending, key = { _, it -> it.name }) { i, type ->
                val total = inMonth.filter { it.type == type }.sumOf { it.homeAmount }
                GroupItem(i, lending.size, dividerInset = 16) {
                    Row(
                        Modifier.fillMaxWidth().clickable { nav.history(EntryFilter(types = setOf(type), from = from, to = to)) }
                            .padding(horizontal = 16.dp, vertical = 14.dp),
                    ) {
                        Text(type.label, Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
                        MoneyText(
                            formatAmount(total), MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                            if (total == 0L) MaterialTheme.colorScheme.onSurfaceVariant else signColor(type.balanceSign),
                        )
                    }
                }
            }
        }
    }
}
