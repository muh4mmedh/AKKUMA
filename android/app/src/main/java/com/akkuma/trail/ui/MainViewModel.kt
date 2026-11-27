package com.akkuma.trail.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.akkuma.trail.data.Repository
import com.akkuma.trail.domain.Attachment
import com.akkuma.trail.domain.Pool
import com.akkuma.trail.domain.PoolMember
import com.akkuma.trail.domain.PoolSummary
import com.akkuma.trail.domain.poolSummary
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
    val allAttachments: List<Attachment> = emptyList(),
    val allPools: List<Pool> = emptyList(),
    val allPoolMembers: List<PoolMember> = emptyList(),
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

    val pools: List<Pool> = allPools.filter { it.profileId == profile?.id }
    val poolNames: Map<Long, String> = pools.associate { it.id to it.name }
    fun poolSummary(pool: Pool): PoolSummary = poolSummary(pool, allPoolMembers, live)
    fun membersOf(poolId: Long): List<PoolMember> = allPoolMembers.filter { it.poolId == poolId }

    private val photosByEntry: Map<Long, List<Attachment>> = allAttachments.groupBy { it.entryId }
    fun photosOf(entryId: Long): List<Attachment> = photosByEntry[entryId].orEmpty()

    /**
     * What a person owes me (negative: what I owe them) as one figure in the main currency,
     * with every other currency converted at today's rate. Null when they are settled.
     */
    fun personTotal(personId: Long): Long? =
        personBalances(live)[personId]?.let { owed -> totalInHome(owed) }?.takeIf { it != 0L }

    /** True when [personTotal] includes money in another currency, so its value moves with the rate. */
    fun personTotalConverted(personId: Long): Boolean =
        personBalances(live)[personId].orEmpty().keys.any { it != home }

    /** Per-currency amounts as one main-currency figure; a currency with no rate at all counts as zero. */
    fun totalInHome(byCurrency: Map<String, Long>): Long =
        byCurrency.entries.sumOf { (currency, amount) -> toHome(amount, currency) ?: 0L }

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
    val poolId: Long? = null,
    val amount: Long? = null,
    val currency: String? = null,
    val rate: Double? = null,
)

class MainViewModel(app: Application) : AndroidViewModel(app) {
    private val repo = Repository.get(app)

    val state: StateFlow<UiState> = combine(
        combine(repo.profiles, repo.activeProfile) { p, a -> p to a },
        combine(repo.entries, repo.people, repo.categories) { e, p, c -> Triple(e, p, c) },
        combine(repo.rates, repo.ratesAt) { r, at -> r to at },
        combine(repo.attachments, repo.pools, repo.poolMembers) { a, p, m -> Triple(a, p, m) },
    ) { (profiles, active), (entries, people, categories), (rates, ratesAt), (attachments, pools, members) ->
        UiState(true, profiles, active, entries, people, categories, rates, ratesAt, attachments, pools, members)
    }.stateIn(viewModelScope, SharingStarted.Eagerly, UiState())

    val themeMode: StateFlow<String> = repo.themeMode
    fun setThemeMode(mode: String) = repo.setThemeMode(mode)

    val filter = MutableStateFlow(EntryFilter())
    val message = MutableStateFlow<String?>(null)
    var prefill = Prefill()

    val images = repo.images

    init {
        viewModelScope.launch { repo.cleanUpImages() }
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

    fun save(
        entry: Entry,
        newPersonName: String? = null,
        addPhotos: List<String> = emptyList(),
        removePhotos: List<Long> = emptyList(),
        done: () -> Unit,
    ) = viewModelScope.launch {
        val personId = newPersonName?.let { repo.addPerson(it, entry.profileId) } ?: entry.personId
        repo.saveEntry(entry.copy(personId = personId), addPhotos, removePhotos)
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

    /** New people named here are created first; [done] gets the new collection's id. */
    fun addPool(name: String, share: Long, people: List<Long>, newPeople: List<String>, done: (Long) -> Unit) = viewModelScope.launch {
        val profile = state.value.profile ?: return@launch
        val created = newPeople.map { repo.addPerson(it, profile.id) }
        done(repo.addPool(profile.id, name, share, people + created))
    }

    fun savePool(pool: Pool) = viewModelScope.launch { repo.savePool(pool) }
    fun addPoolMembers(pool: Pool, people: List<Long>, newPeople: List<String>) = viewModelScope.launch {
        val created = newPeople.map { repo.addPerson(it, pool.profileId) }
        repo.addPoolMembers(pool, people + created)
    }
    /** Records the refunds of a settlement, one "Refunded" entry per person getting money back. */
    fun recordRefunds(plan: com.akkuma.trail.domain.SettlementPlan) = viewModelScope.launch {
        val pool = plan.summary.pool
        val now = System.currentTimeMillis()
        plan.refunds.forEach { line ->
            repo.saveEntry(
                Entry(
                    type = EntryType.REFUNDED, amount = line.net, currency = state.value.home, rate = 1.0, homeAmount = line.net,
                    date = now, personId = line.personId, poolId = pool.id, note = "Settle-up", profileId = pool.profileId,
                ),
            )
        }
        message.value = "Refunds recorded"
    }

    fun savePoolMember(member: PoolMember) = viewModelScope.launch { repo.savePoolMember(member) }
    fun removePoolMember(id: Long) = viewModelScope.launch { repo.removePoolMember(id) }
    fun deletePool(id: Long, done: () -> Unit) = viewModelScope.launch {
        if (repo.deletePool(id)) done() else message.value = "This collection has payments in it, so it can be closed but not deleted."
    }

    suspend fun backup(out: java.io.OutputStream) = repo.exportBackup(out)
    suspend fun csv(): String = repo.exportCsv(state.value.profile?.id ?: 0)

    fun restoreBackup(open: () -> java.io.InputStream?) = viewModelScope.launch {
        val result = runCatching { open() ?: error("Could not open that file.") }
            .fold({ input -> input.use { repo.importBackup(it) } }, { Result.failure(it) })
        message.value = result.fold(
            onSuccess = { "Backup restored" },
            onFailure = { "Restore failed: " + (it as? IllegalArgumentException)?.message.orEmpty().ifEmpty { "this file is not a valid Trail backup." } + " Your data was not changed." },
        )
    }
}
