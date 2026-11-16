package com.akkuma.trail.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.akkuma.trail.data.Repository
import com.akkuma.trail.domain.Category
import com.akkuma.trail.domain.ChangeLog
import com.akkuma.trail.domain.Entry
import com.akkuma.trail.domain.EntryFilter
import com.akkuma.trail.domain.EntryType
import com.akkuma.trail.domain.Person
import com.akkuma.trail.domain.Profile
import com.akkuma.trail.domain.convert
import com.akkuma.trail.domain.personBalances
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
    val profiles: List<Profile> = emptyList(),
    val activeId: Long = 0,
    val allEntries: List<Entry> = emptyList(),
    val allPeople: List<Person> = emptyList(),
    val allCategories: List<Category> = emptyList(),
    val rates: Map<String, Double> = emptyMap(),
    val ratesAt: Long = 0,
) {
    /** The ledger being shown: the chosen profile, or the first usable one if that is gone. */
    val profile: Profile? = profiles.find { it.id == activeId && !it.archived }
        ?: profiles.firstOrNull { !it.archived }
    val home: String = profile?.homeCurrency ?: "LKR"

    // Everything below is the active profile only; screens never see another profile's data.
    val entries: List<Entry> = allEntries.filter { it.profileId == profile?.id }
    val people: List<Person> = allPeople.filter { it.profileId == profile?.id }
    val categories: List<Category> = allCategories.filter { it.profileId == profile?.id }
    val live: List<Entry> = entries.filter { it.deletedAt == null }
    val trash: List<Entry> = entries.filter { it.deletedAt != null }.sortedByDescending { it.deletedAt }
    val personNames: Map<Long, String> = people.associate { it.id to it.name }
    val categoryNames: Map<Long, String> = categories.associate { it.id to it.name }

    fun entriesOf(profileId: Long): List<Entry> = allEntries.filter { it.profileId == profileId }

    /** Today's rate if we have one, otherwise the rate of the latest entry in that currency. */
    fun rateToHome(currency: String): Double? =
        rateFor(rates, currency, home)
            ?: live.filter { it.currency == currency }.maxByOrNull { it.date }?.rate

    /**
     * For a repayment with [personId]: the currency of what is outstanding in that direction
     * (the largest one if there are several), or null if nothing is.
     */
    fun owedCurrency(personId: Long?, type: EntryType): String? {
        val wanted = when (type) {
            EntryType.GOT_BACK -> 1
            EntryType.PAID_BACK -> -1
            else -> return null
        }
        return personBalances(live)[personId].orEmpty()
            .filterValues { it * wanted > 0 }
            .maxByOrNull { (currency, amount) -> toHome(kotlin.math.abs(amount), currency) ?: 0L }?.key
    }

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
    private val repo = Repository.get(app)

    val state: StateFlow<UiState> = combine(
        combine(repo.profiles, repo.activeProfile) { p, a -> p to a },
        combine(repo.entries, repo.people, repo.categories) { e, p, c -> Triple(e, p, c) },
        repo.rates, repo.ratesAt,
    ) { (profiles, active), (entries, people, categories), rates, ratesAt ->
        UiState(true, profiles, active, entries, people, categories, rates, ratesAt)
    }.stateIn(viewModelScope, SharingStarted.Eagerly, UiState())

    val themeMode: StateFlow<String> = repo.themeMode
    fun setThemeMode(mode: String) = repo.setThemeMode(mode)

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

    /** Switching ledgers clears the History filter, which refers to the old profile's people and categories. */
    fun switchProfile(id: Long) {
        filter.value = EntryFilter()
        repo.setActiveProfile(id)
    }

    fun addProfile(name: String, currency: String, color: Int) = viewModelScope.launch {
        filter.value = EntryFilter()
        repo.addProfile(name, currency, color)
    }

    fun saveProfile(profile: Profile) = viewModelScope.launch { repo.saveProfile(profile) }
    fun deleteProfile(id: Long) = viewModelScope.launch { repo.deleteProfile(id); message.value = "Profile deleted" }

    fun refreshRates() = viewModelScope.launch {
        message.value = if (repo.refreshRates()) "Rates updated" else "Could not get rates. Check your connection."
    }

    fun save(entry: Entry, newPersonName: String? = null, done: () -> Unit) = viewModelScope.launch {
        val personId = newPersonName?.let { repo.addPerson(it, entry.profileId) } ?: entry.personId
        repo.saveEntry(entry.copy(personId = personId))
        done()
    }

    fun delete(id: Long) = viewModelScope.launch { repo.deleteEntry(id); message.value = "Moved to Trash" }
    fun restore(id: Long) = viewModelScope.launch { repo.restoreEntry(id); message.value = "Restored" }
    fun addPerson(name: String) = viewModelScope.launch { state.value.profile?.let { repo.addPerson(name, it.id) } }
    fun savePerson(person: Person) = viewModelScope.launch { repo.savePerson(person) }
    fun addCategory(name: String, added: (Long) -> Unit = {}) = viewModelScope.launch {
        state.value.profile?.let { added(repo.addCategory(name, it.id)) }
    }
    fun saveCategory(category: Category) = viewModelScope.launch { repo.saveCategory(category) }

    suspend fun backupJson(): String = repo.exportBackup()
    suspend fun csv(): String = repo.exportCsv(state.value.profile?.id ?: 0)

    fun restoreBackup(json: String) = viewModelScope.launch {
        message.value = repo.importBackup(json).fold(
            onSuccess = { "Backup restored" },
            onFailure = { "Restore failed: " + (it as? IllegalArgumentException)?.message.orEmpty().ifEmpty { "this file is not a valid Trail backup." } + " Your data was not changed." },
        )
    }
}
