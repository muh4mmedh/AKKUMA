package com.akkuma.trail.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.akkuma.trail.domain.EntryType
import com.akkuma.trail.domain.SettleLine
import com.akkuma.trail.domain.SplitMode
import com.akkuma.trail.domain.formatAmount
import com.akkuma.trail.domain.settle
import com.akkuma.trail.domain.settlementMessage
import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * Finishing a collection: the summary, a fair split of what was spent, and who gets money back
 * or still has to pay. The chosen split is saved with the collection, so the closed collection
 * and the Money to collect list use the same result.
 */
@Composable
fun SettleScreen(state: UiState, vm: MainViewModel, nav: Nav, id: Long) {
    val pool = state.pools.find { it.id == id }
    val profile = state.profile
    if (pool == null || profile == null) {
        SubScreen("Settle", nav::back) { }
        return
    }
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val mode = SplitMode.of(pool.split)
    val plan = settle(state.poolSummary(pool), mode, pool.includeMe)
    val spending = state.live.filter { it.poolId == id && it.type == EntryType.EXPENSE }.sortedBy { it.date }
    var confirmRefunds by remember { mutableStateOf(false) }
    val home = state.home

    fun withPdf(use: (File) -> Unit) = scope.launch {
        val file = File(sharedDir(context), "${pool.name.replace(Regex("[^\\w-]+"), "-")}-summary.pdf")
        val labels = spending.map { it to it.note.ifBlank { state.categoryNames[it.categoryId] ?: "Expense" } }
        val ok = withContext(Dispatchers.IO) {
            runCatching { writeSettlementPdf(plan, profile, state.personNames, labels, profile.logo?.let(vm.images::file), file) }.isSuccess
        }
        if (ok) use(file) else vm.message.value = "Could not make the PDF"
    }

    SubScreen(
        "Settle ${pool.name}", nav::back,
        actions = {
            IconButton(onClick = { shareText(context, settlementMessage(plan, state.personNames, home), "Send summary") }) {
                Icon(Icons.Filled.Share, "Send summary as a message")
            }
            IconButton(onClick = { withPdf { printPdf(context, it, "${pool.name} summary") } }) { Icon(Icons.Filled.Print, "Print summary") }
        },
    ) { padding ->
        LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(bottom = 32.dp)) {
            item {
                val on = Color.White
                Column(
                    Modifier.padding(horizontal = 16.dp).fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(heroBrush())
                        .border(1.dp, on.copy(alpha = 0.22f), RoundedCornerShape(28.dp)).padding(24.dp),
                ) {
                    Text(if (plan.leftover >= 0) "Left over" else "Short by", style = MaterialTheme.typography.labelLarge, color = on.copy(alpha = 0.8f))
                    MoneyText(formatAmount(kotlin.math.abs(plan.leftover)), MaterialTheme.typography.displaySmall.copy(fontWeight = FontWeight.SemiBold), on, currency = home)
                    Spacer(Modifier.height(14.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Figure("Collected", formatAmount(plan.collected), Modifier.weight(1f))
                        Figure("Spent", formatAmount(plan.spent), Modifier.weight(1f))
                        Figure("People", "${plan.lines.size}", Modifier.weight(1f))
                    }
                }
            }
            item { SectionTitle("How to split what was spent") }
            item {
                Block {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                            SplitMode.entries.forEachIndexed { i, m ->
                                SegmentedButton(
                                    selected = m == mode, onClick = { vm.savePool(pool.copy(split = m.name)) },
                                    shape = SegmentedButtonDefaults.itemShape(i, SplitMode.entries.size),
                                    colors = SegmentedButtonDefaults.colors(
                                        inactiveContainerColor = Color.Transparent,
                                        activeContainerColor = MaterialTheme.colorScheme.primaryContainer,
                                        activeContentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                                    ),
                                ) { Text(m.label) }
                            }
                        }
                        Text(mode.explain, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Row(Modifier.fillMaxWidth().clickable { vm.savePool(pool.copy(includeMe = !pool.includeMe)) }, verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text("Count me in the split", style = MaterialTheme.typography.bodyLarge)
                                Text(
                                    "Turn on if you went too. Anything you paid beyond what was collected counts as your part.",
                                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            Switch(pool.includeMe, { vm.savePool(pool.copy(includeMe = it)) })
                        }
                    }
                }
            }
            item { SectionTitle("Each person") }
            itemsIndexed(plan.lines, key = { _, l -> "s${l.personId ?: -1}" }) { i, line ->
                GroupItem(i, plan.lines.size) { SettleRow(state, line) }
            }
            item {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (plan.refunds.isNotEmpty()) {
                        val refundTotal = plan.refunds.sumOf { it.net }
                        val waitingFor = plan.toPay.sumOf { -it.net }
                        if (waitingFor > 0) {
                            Text(
                                "Refunds come to $home ${formatAmount(refundTotal)}, which is ${formatAmount(refundTotal - plan.leftover.coerceAtLeast(0))} " +
                                    "more than you have left until " +
                                    plan.toPay.joinToString(" and ") { state.personNames[it.personId] ?: "?" } + " pay" +
                                    (if (plan.toPay.size == 1) "s" else "") + " their part.",
                                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        Button(onClick = { confirmRefunds = true }, modifier = Modifier.fillMaxWidth().height(52.dp)) {
                            Text("Record refunds ($home ${formatAmount(refundTotal)})", fontWeight = FontWeight.SemiBold)
                        }
                    }
                    OutlinedButton(onClick = { withPdf { printPdf(context, it, "${pool.name} summary") } }, modifier = Modifier.fillMaxWidth().height(52.dp)) {
                        Icon(Icons.Filled.Print, null, Modifier.size(18.dp)); Spacer(Modifier.width(8.dp)); Text("Print or save summary")
                    }
                    OutlinedButton(onClick = { withPdf { shareFile(context, it, "application/pdf", settlementMessage(plan, state.personNames, home), "Share summary") } }, modifier = Modifier.fillMaxWidth().height(52.dp)) {
                        Icon(Icons.Filled.Share, null, Modifier.size(18.dp)); Spacer(Modifier.width(8.dp)); Text("Share summary PDF")
                    }
                    if (!pool.closed) {
                        TextButton(onClick = { vm.savePool(pool.copy(closed = true)); nav.back() }, modifier = Modifier.fillMaxWidth()) {
                            Text("Mark the event as over and close it")
                        }
                    } else {
                        Text(
                            "This collection is closed. Anyone who still has to pay is listed under Money to collect.",
                            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        }
    }

    if (confirmRefunds) ConfirmDialog(
        "Record the refunds?",
        "This records money given back to ${plan.refunds.size} ${if (plan.refunds.size == 1) "person" else "people"}: " +
            plan.refunds.joinToString(", ") { "${state.personNames[it.personId] ?: "?"} ${formatAmount(it.net)}" } +
            ". Do it once you have actually handed it over.",
        "Record", { vm.recordRefunds(plan) }, { confirmRefunds = false },
    )
}

@Composable
private fun Figure(label: String, value: String, modifier: Modifier) {
    val on = Color.White
    Column(modifier.clip(RoundedCornerShape(16.dp)).background(on.copy(alpha = 0.14f)).padding(horizontal = 12.dp, vertical = 10.dp)) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = on.copy(alpha = 0.8f))
        Text(value, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold, color = on, maxLines = 1)
    }
}

@Composable
private fun SettleRow(state: UiState, l: SettleLine) {
    val me = l.personId == null
    val name = if (me) "You" else state.personNames[l.personId] ?: "Unknown"
    Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        Initial(name)
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f)) {
            Text(name, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(
                if (me) "Your part ${formatAmount(l.fair)} · you covered ${formatAmount(l.paid.coerceAtLeast(0))}"
                else "Fair part ${formatAmount(l.fair)} · put in ${formatAmount(l.paid)}",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        val (text, color) = when {
            me -> "Organiser" to MaterialTheme.colorScheme.onSurfaceVariant
            l.net > 0 -> "Gets back ${formatAmount(l.net)}" to moneyIn()
            l.net < 0 -> "Pays ${formatAmount(-l.net)}" to moneyOut()
            else -> "Square" to MaterialTheme.colorScheme.onSurfaceVariant
        }
        Text(
            text, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold, color = color,
            modifier = Modifier.clip(CircleShape).background(color.copy(alpha = 0.14f)).padding(horizontal = 10.dp, vertical = 5.dp),
        )
    }
}
