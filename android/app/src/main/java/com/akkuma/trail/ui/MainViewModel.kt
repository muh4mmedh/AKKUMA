package com.akkuma.trail.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.akkuma.trail.data.Prefs
import com.akkuma.trail.data.Repository
import com.akkuma.trail.domain.Category
import com.akkuma.trail.domain.ChangeLog
import com.akkuma.trail.domain.Entry
import com.akkuma.trail.domain.EntryFilter
import com.akkuma.trail.domain.EntryType
import com.akkuma.trail.domain.Person
import com.akkuma.trail.domain.convert
import com.akkuma.trail.domain.rateFor
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

data class UiState(
    val loaded: Boolean = false,
    val entries: List<Entry> = emptyList(),
    val people: List<Person> = emptyList(),
    val categories: List<Category> = emptyList(),
    val homeChosen: Boolean = true,
    val home: String = "LKR",
    val rates: Map<String, Double> = emptyMap(),
    val ratesAt: Long = 0,
) {
    val live: List<Entry> = entries.filter { it.deletedAt == null }
    val trash: List<Entry> = entries.filter { it.deletedAt != null }.sortedByDescending { it.deletedAt }
    val personNames: Map<Long, String> = people.associate { it.id to it.name }
    val categoryNames: Map<Long, String> = categories.associate { it.id to it.name }

    /** Today's rate if we have one, otherwise the rate of the latest entry in that currency. */
    fun rateToHome(currency: String): Double? =
        rateFor(rates, currency, home)
            ?: live.filter { it.currency == currency }.maxByOrNull { it.date }?.rate

    fun toHome(amount: Long, currency: String): Long? =
        if (currency == home) amount else rateToHome(currency)?.let { convert(amount, it) }
}

/** Values the entry form starts from when it is opened from a shortcut. */
data class Prefill(
    val type: EntryType = EntryType.EXPENSE,
    val personId: Long? = null,
    val amount: Long? = null,
    val currency: String? = null,
    val rate: Double? = null,
)

class MainViewModel(app: Application) : AndroidViewModel(app) {
    private val repo = Repository(app)

    val state: StateFlow<UiState> = combine(
        combine(repo.entries, repo.people, repo.categories) { e, p, c -> Triple(e, p, c) },
        repo.homeCurrency, repo.rates, repo.ratesAt,
    ) { (entries, people, categories), home, rates, ratesAt ->
        UiState(true, entries, people, categories, home != null, home ?: Prefs.defaultCurrency(), rates, ratesAt)
    }.stateIn(viewModelScope, SharingStarted.Eagerly, UiState())

    val filter = MutableStateFlow(EntryFilter())
    val message = MutableStateFlow<String?>(null)
    var prefill = Prefill()

    init {
        // Rates older than 12 hours are refreshed quietly; failure just keeps the cache.
        if (System.currentTimeMillis() - repo.ratesAt.value > 12 * 3600_000L) {
            viewModelScope.launch { repo.refreshRates() }
        }
    }

    fun changes(entryId: Long): Flow<List<ChangeLog>> = repo.changes(entryId)
    fun setHome(code: String) = repo.setHomeCurrency(code)

    fun refreshRates() = viewModelScope.launch {
        message.value = if (repo.refreshRates()) "Rates updated" else "Could not get rates. Check your connection."
    }

    fun save(entry: Entry, newPersonName: String? = null, done: () -> Unit) = viewModelScope.launch {
        val personId = newPersonName?.let { repo.addPerson(it) } ?: entry.personId
        repo.saveEntry(entry.copy(personId = personId))
        done()
    }

    fun delete(id: Long) = viewModelScope.launch { repo.deleteEntry(id); message.value = "Moved to Trash" }
    fun restore(id: Long) = viewModelScope.launch { repo.restoreEntry(id); message.value = "Restored" }
    fun addPerson(name: String) = viewModelScope.launch { repo.addPerson(name) }
    fun savePerson(person: Person) = viewModelScope.launch { repo.savePerson(person) }
    fun addCategory(name: String, added: (Long) -> Unit = {}) = viewModelScope.launch { added(repo.addCategory(name)) }
    fun saveCategory(category: Category) = viewModelScope.launch { repo.saveCategory(category) }

    suspend fun backupJson(): String = repo.exportBackup()
    suspend fun csv(): String = repo.exportCsv()

    fun restoreBackup(json: String) = viewModelScope.launch {
        message.value = repo.importBackup(json).fold(
            onSuccess = { "Backup restored" },
            onFailure = { "Restore failed: " + (it as? IllegalArgumentException)?.message.orEmpty().ifEmpty { "this file is not a valid Trail backup." } + " Your data was not changed." },
        )
    }
}
