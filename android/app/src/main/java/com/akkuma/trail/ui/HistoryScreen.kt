package com.akkuma.trail.ui

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.akkuma.trail.domain.EntryType
import com.akkuma.trail.domain.formatAmount
import com.akkuma.trail.domain.formatDate
import com.akkuma.trail.domain.runningBalances
import java.time.ZoneId

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HistoryScreen(state: UiState, vm: MainViewModel, nav: Nav) {
    val filter by vm.filter.collectAsStateWithLifecycle()
    val shown = filter.apply(state.live, state.personNames, state.categoryNames)
    // A running balance only means something when every entry is in the list.
    val running = if (filter.isEmpty) runningBalances(state.live, start = state.accounts.sumOf { it.opening }) else emptyMap()
    var sheet by remember { mutableStateOf(false) }
    val extraFilters = listOfNotNull(filter.personId, filter.categoryId, filter.from, filter.to).size

    Scaffold(containerColor = Color.Transparent, topBar = { TopAppBar(title = { Text("History", fontWeight = FontWeight.SemiBold) }, colors = flatBar()) }) { padding ->
        Column(Modifier.fillMaxSize().padding(padding)) {
            OutlinedTextField(
                filter.query, { vm.filter.value = filter.copy(query = it) },
                placeholder = { Text("Search notes, people, categories") },
                leadingIcon = { Icon(Icons.Filled.Search, null) },
                trailingIcon = {
                    if (filter.query.isNotEmpty()) IconButton(onClick = { vm.filter.value = filter.copy(query = "") }) {
                        Icon(Icons.Filled.Close, "Clear search")
                    }
                },
                singleLine = true,
                shape = RoundedCornerShape(28.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedContainerColor = glassFill(),
                    focusedContainerColor = glassFill(),
                    unfocusedBorderColor = glassEdge(),
                ),
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
            )
            Row(
                Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(top = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                FilterChip(
                    selected = extraFilters > 0, onClick = { sheet = true },
                    label = { Text(if (extraFilters > 0) "Filters · $extraFilters" else "Filters") },
                    leadingIcon = { Icon(Icons.Filled.Tune, null, Modifier.size(18.dp)) },
                )
                EntryType.entries.forEach { type ->
                    FilterChip(
                        selected = type in filter.types,
                        onClick = {
                            vm.filter.value = filter.copy(types = if (type in filter.types) filter.types - type else filter.types + type)
                        },
                        label = { Text(type.label) },
                    )
                }
            }
            if (!filter.isEmpty) {
                val net = shown.sumOf { it.homeAmount * it.type.balanceSign }
                Row(Modifier.fillMaxWidth().padding(start = 28.dp, end = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        "${shown.size} ${if (shown.size == 1) "entry" else "entries"} · net ${state.home} ${formatAmount(net)}",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.weight(1f),
                    )
                    TextButton(onClick = { vm.filter.value = com.akkuma.trail.domain.EntryFilter() }) { Text("Clear") }
                }
            }
            LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 104.dp)) {
                if (shown.isEmpty()) item {
                    EmptyHint(if (filter.isEmpty) "Nothing recorded yet. Tap + to add your first entry." else "No entries match these filters.")
                }
                entryDays(state, shown, trailing = { e -> running[e.id]?.let { "Bal ${formatAmount(it)}" } }) { nav.go("entry/${it.id}") }
            }
        }
    }

    if (sheet) FilterSheet(state, vm) { sheet = false }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun FilterSheet(state: UiState, vm: MainViewModel, onDismiss: () -> Unit) {
    val filter by vm.filter.collectAsStateWithLifecycle()
    var dialog by remember { mutableStateOf("") }
    val zone = ZoneId.systemDefault()

    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(Modifier.padding(horizontal = 16.dp).padding(bottom = 24.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("Filters", style = MaterialTheme.typography.titleMedium)
            TapField("Person", state.personNames[filter.personId].orEmpty(), onClear = { vm.filter.value = filter.copy(personId = null) }) { dialog = "person" }
            TapField("Category", state.categoryNames[filter.categoryId].orEmpty(), onClear = { vm.filter.value = filter.copy(categoryId = null) }) { dialog = "category" }
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                TapField("From", filter.from?.let { formatDate(it) }.orEmpty(), Modifier.weight(1f), onClear = { vm.filter.value = filter.copy(from = null) }) { dialog = "from" }
                TapField("To", filter.to?.let { formatDate(it) }.orEmpty(), Modifier.weight(1f), onClear = { vm.filter.value = filter.copy(to = null) }) { dialog = "to" }
            }
            Button(onClick = onDismiss, modifier = Modifier.fillMaxWidth()) { Text("Done") }
        }
    }

    when (dialog) {
        "person" -> PickerDialog("Person", state.people, { it.name }, { vm.filter.value = filter.copy(personId = it.id) }, { dialog = "" })
        "category" -> PickerDialog("Category", state.categories, { it.name }, { vm.filter.value = filter.copy(categoryId = it.id) }, { dialog = "" })
        "from" -> DateDialog(filter.from, { vm.filter.value = filter.copy(from = it.atStartOfDay(zone).toInstant().toEpochMilli()) }, { dialog = "" })
        "to" -> DateDialog(filter.to, {
            vm.filter.value = filter.copy(to = it.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli() - 1)
        }, { dialog = "" })
    }
}
