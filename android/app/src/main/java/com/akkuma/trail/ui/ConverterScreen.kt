package com.akkuma.trail.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.SwapVert
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.akkuma.trail.domain.EntryType
import com.akkuma.trail.domain.convert
import com.akkuma.trail.domain.formatAmount
import com.akkuma.trail.domain.formatDateTime
import com.akkuma.trail.domain.parseAmount
import com.akkuma.trail.domain.rateFor

@Composable
fun ConverterScreen(state: UiState, vm: MainViewModel, nav: Nav) {
    var from by remember { mutableStateOf(if (state.home == "USD") "LKR" else "USD") }
    var to by remember { mutableStateOf(state.home) }
    var amountText by remember { mutableStateOf("") }
    val rate = remember { RateInput(rateFor(state.rates, from, to)) }
    var picking by remember { mutableStateOf("") }

    // Fresh rates replace the shown rate unless the user typed their own.
    LaunchedEffect(state.ratesAt, from, to) {
        if (rate.exact != null || rate.text.isEmpty()) rate.set(rateFor(state.rates, from, to))
    }

    val amount = parseAmount(amountText)
    val result = amount?.let { a -> rate.value?.let { convert(a, it) } }

    SubScreen("Currency converter", nav::back) { padding ->
        Column(
            Modifier.fillMaxSize().padding(padding).imePadding().verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                TapField("From", from, Modifier.width(112.dp)) { picking = "from" }
                OutlinedTextField(
                    amountText, { amountText = it.filter { c -> c.isDigit() || c == '.' || c == ',' }.take(18) },
                    label = { Text("Amount") }, singleLine = true,
                    isError = amountText.isNotEmpty() && amount == null,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    modifier = Modifier.weight(1f),
                )
            }
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                TapField("To", to, Modifier.width(112.dp)) { picking = "to" }
                IconButton(onClick = { val old = from; from = to; to = old; rate.set(rateFor(state.rates, from, to)) }) {
                    Icon(Icons.Filled.SwapVert, "Swap currencies")
                }
            }
            OutlinedTextField(
                rate.text, rate::type,
                label = { Text("Rate: 1 $from in $to") }, singleLine = true,
                isError = rate.value == null,
                supportingText = {
                    Text(
                        when {
                            rate.value == null -> "No saved rate. Type one, or go online and tap refresh."
                            state.ratesAt != 0L && rate.exact != null -> "Rate from ${formatDateTime(state.ratesAt)}"
                            else -> "Your own rate"
                        },
                    )
                },
                trailingIcon = {
                    IconButton(onClick = { rate.set(rateFor(state.rates, from, to)); vm.refreshRates() }) { Icon(Icons.Filled.Refresh, "Get latest rate") }
                },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                modifier = Modifier.fillMaxWidth(),
            )
            Card(
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(Modifier.padding(20.dp)) {
                    Text(
                        if (amount != null) "$from ${formatAmount(amount)} is" else "Result",
                        style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onPrimaryContainer,
                    )
                    Text(
                        "$to ${result?.let(::formatAmount) ?: "-"}",
                        style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onPrimaryContainer,
                    )
                }
            }
            Text("Save this amount as an entry", style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                listOf(EntryType.INCOME to "As income", EntryType.EXPENSE to "As expense").forEach { (type, label) ->
                    OutlinedButton(
                        enabled = amount != null,
                        onClick = {
                            // The typed rate only carries over when it converts into the main currency.
                            nav.newEntry(Prefill(type = type, amount = amount, currency = from, rate = rate.value.takeIf { to == state.home && from != state.home }))
                        },
                        modifier = Modifier.weight(1f),
                    ) { Text(label) }
                }
            }
        }
    }

    when (picking) {
        "from" -> CurrencyDialog(state, { from = it; rate.set(rateFor(state.rates, from, to)) }, { picking = "" })
        "to" -> CurrencyDialog(state, { to = it; rate.set(rateFor(state.rates, from, to)) }, { picking = "" })
    }
}
