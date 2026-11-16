package com.akkuma.trail.data

import android.content.Context
import androidx.room.withTransaction
import com.akkuma.trail.domain.BackupData
import com.akkuma.trail.domain.Category
import com.akkuma.trail.domain.ChangeLog
import com.akkuma.trail.domain.DEFAULT_CATEGORIES
import com.akkuma.trail.domain.Entry
import com.akkuma.trail.domain.Person
import com.akkuma.trail.domain.Profile
import com.akkuma.trail.domain.changeFor
import com.akkuma.trail.domain.decodeBackup
import com.akkuma.trail.domain.encodeBackup
import com.akkuma.trail.domain.parseRates
import com.akkuma.trail.domain.toCsv
import java.net.HttpURLConnection
import java.net.URL
import java.time.ZoneId
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.withContext

private const val RATES_URL = "https://open.er-api.com/v6/latest/USD"

class Repository private constructor(context: Context) {
    companion object {
        @Volatile private var instance: Repository? = null

        /** One repository (and one database connection) for the whole app. */
        fun get(context: Context): Repository =
            instance ?: synchronized(this) { instance ?: Repository(context.applicationContext).also { instance = it } }

        /** Tests run several fresh apps in one process; each needs its own database. */
        fun resetForTests() = synchronized(this) {
            instance?.db?.close()
            instance = null
        }
    }

    private val db = TrailDb.open(context)
    private val dao = db.dao()
    private val prefs = Prefs(context)

    val profiles: Flow<List<Profile>> = dao.profiles()
    val entries: Flow<List<Entry>> = dao.entries()
    val people: Flow<List<Person>> = dao.people()
    val categories: Flow<List<Category>> = dao.categories()
    fun changes(entryId: Long): Flow<List<ChangeLog>> = dao.changes(entryId)

    private val _active = MutableStateFlow(prefs.activeProfile)
    val activeProfile: StateFlow<Long> = _active

    fun setActiveProfile(id: Long) {
        prefs.activeProfile = id
        _active.value = id
    }

    /** A new profile starts with the default categories and becomes the active one. */
    suspend fun addProfile(name: String, homeCurrency: String, color: Int): Long {
        val id = db.withTransaction {
            val id = dao.insertProfile(Profile(name = name.trim(), homeCurrency = homeCurrency, color = color))
            dao.insertCategories(DEFAULT_CATEGORIES.map { Category(name = it, profileId = id) })
            id
        }
        setActiveProfile(id)
        return id
    }

    suspend fun saveProfile(profile: Profile) = dao.updateProfile(profile)

    /** Removes a profile and everything in it. There is no undo; callers confirm first. */
    suspend fun deleteProfile(id: Long) = db.withTransaction {
        dao.dropChangesOf(id); dao.dropEntriesOf(id); dao.dropPeopleOf(id); dao.dropCategoriesOf(id); dao.dropProfile(id)
    }

    private val _theme = MutableStateFlow(prefs.themeMode)
    val themeMode: StateFlow<String> = _theme

    fun setThemeMode(mode: String) {
        prefs.themeMode = mode
        _theme.value = mode
    }

    private val _rates = MutableStateFlow(prefs.rates)
    val rates: StateFlow<Map<String, Double>> = _rates
    private val _ratesAt = MutableStateFlow(prefs.ratesAt)
    val ratesAt: StateFlow<Long> = _ratesAt

    /** Fetches fresh rates. On any failure the cached ones stay in place and this returns false. */
    suspend fun refreshRates(): Boolean = withContext(Dispatchers.IO) {
        val fresh = runCatching {
            val conn = URL(RATES_URL).openConnection() as HttpURLConnection
            conn.connectTimeout = 8000
            conn.readTimeout = 8000
            try {
                conn.inputStream.bufferedReader().use { it.readText() }
            } finally {
                conn.disconnect()
            }
        }.getOrNull()?.let(::parseRates) ?: return@withContext false
        val now = System.currentTimeMillis()
        prefs.saveRates(fresh, now)
        _rates.value = fresh
        _ratesAt.value = now
        true
    }

    /** Every write to an entry goes through here so it always gets its change-log row. */
    suspend fun saveEntry(entry: Entry): Long = db.withTransaction {
        val now = System.currentTimeMillis()
        if (entry.id == 0L) {
            val id = dao.insertEntry(entry)
            dao.insertChange(changeFor("CREATE", null, entry.copy(id = id), now))
            id
        } else {
            val before = dao.entry(entry.id) ?: return@withTransaction entry.id
            if (before != entry) {
                dao.updateEntry(entry)
                dao.insertChange(changeFor("EDIT", before, entry, now))
            }
            entry.id
        }
    }

    suspend fun deleteEntry(id: Long) = setDeleted(id, true)
    suspend fun restoreEntry(id: Long) = setDeleted(id, false)

    private suspend fun setDeleted(id: Long, deleted: Boolean) = db.withTransaction {
        val before = dao.entry(id) ?: return@withTransaction
        if ((before.deletedAt != null) == deleted) return@withTransaction
        val now = System.currentTimeMillis()
        val after = before.copy(deletedAt = if (deleted) now else null)
        dao.updateEntry(after)
        dao.insertChange(changeFor(if (deleted) "DELETE" else "RESTORE", before, after, now))
    }

    suspend fun addPerson(name: String, profileId: Long): Long = dao.insertPerson(Person(name = name.trim(), profileId = profileId))
    suspend fun savePerson(person: Person) = dao.updatePerson(person)
    suspend fun addCategory(name: String, profileId: Long): Long = dao.insertCategory(Category(name = name.trim(), profileId = profileId))
    suspend fun saveCategory(category: Category) = dao.updateCategory(category)

    suspend fun exportBackup(): String = db.withTransaction {
        encodeBackup(
            BackupData(
                profiles = dao.allProfiles(),
                entries = dao.allEntries(),
                people = dao.allPeople(),
                categories = dao.allCategories(),
                changes = dao.allChanges(),
            ),
        )
    }

    /** Replaces everything with the backup. Nothing is touched unless the file decodes cleanly. */
    suspend fun importBackup(json: String): Result<Unit> = decodeBackup(json).mapCatching { data ->
        require(data.profiles.isNotEmpty()) { "This backup has no profiles in it." }
        db.withTransaction {
            dao.clearEntries(); dao.clearPeople(); dao.clearCategories(); dao.clearChanges(); dao.clearProfiles()
            dao.putProfiles(data.profiles)
            dao.putPeople(data.people)
            dao.putCategories(data.categories)
            dao.putEntries(data.entries)
            dao.putChanges(data.changes)
        }
        setActiveProfile((data.profiles.firstOrNull { !it.archived } ?: data.profiles.first()).id)
    }

    suspend fun exportCsv(profileId: Long): String = toCsv(
        dao.allEntries().filter { it.profileId == profileId },
        dao.allPeople().associate { it.id to it.name },
        dao.allCategories().associate { it.id to it.name },
        ZoneId.systemDefault(),
    )
}
