package com.akkuma.trail.data

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Update
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import com.akkuma.trail.domain.Attachment
import com.akkuma.trail.domain.Category
import com.akkuma.trail.domain.ChangeLog
import com.akkuma.trail.domain.Entry
import com.akkuma.trail.domain.Person
import com.akkuma.trail.domain.Profile
import kotlinx.coroutines.flow.Flow

@Dao
interface TrailDao {
    @Query("SELECT * FROM Profile ORDER BY id") fun profiles(): Flow<List<Profile>>
    @Insert suspend fun insertProfile(profile: Profile): Long
    @Update suspend fun updateProfile(profile: Profile)
    @Insert suspend fun insertCategories(list: List<Category>)
    @Query("SELECT * FROM Profile") suspend fun allProfiles(): List<Profile>
    @Query("DELETE FROM Profile") suspend fun clearProfiles()
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun putProfiles(list: List<Profile>)
    @Query("DELETE FROM ChangeLog WHERE entryId IN (SELECT id FROM Entry WHERE profileId = :id)") suspend fun dropChangesOf(id: Long)
    @Query("DELETE FROM Entry WHERE profileId = :id") suspend fun dropEntriesOf(id: Long)
    @Query("DELETE FROM Person WHERE profileId = :id") suspend fun dropPeopleOf(id: Long)
    @Query("DELETE FROM Category WHERE profileId = :id") suspend fun dropCategoriesOf(id: Long)
    @Query("DELETE FROM Profile WHERE id = :id") suspend fun dropProfile(id: Long)

    @Query("SELECT * FROM Entry") fun entries(): Flow<List<Entry>>
    @Query("SELECT * FROM Person ORDER BY name COLLATE NOCASE") fun people(): Flow<List<Person>>
    @Query("SELECT * FROM Category ORDER BY id") fun categories(): Flow<List<Category>>
    @Query("SELECT * FROM ChangeLog WHERE entryId = :entryId ORDER BY at DESC, id DESC")
    fun changes(entryId: Long): Flow<List<ChangeLog>>

    @Query("SELECT * FROM Entry WHERE id = :id") suspend fun entry(id: Long): Entry?
    @Insert suspend fun insertEntry(entry: Entry): Long
    @Update suspend fun updateEntry(entry: Entry)
    @Insert suspend fun insertChange(change: ChangeLog)
    @Insert suspend fun insertPerson(person: Person): Long
    @Update suspend fun updatePerson(person: Person)
    @Insert suspend fun insertCategory(category: Category): Long
    @Update suspend fun updateCategory(category: Category)

    @Query("SELECT * FROM Entry") suspend fun allEntries(): List<Entry>
    @Query("SELECT * FROM Person") suspend fun allPeople(): List<Person>
    @Query("SELECT * FROM Category") suspend fun allCategories(): List<Category>
    @Query("SELECT * FROM ChangeLog") suspend fun allChanges(): List<ChangeLog>

    @Query("DELETE FROM Entry") suspend fun clearEntries()
    @Query("DELETE FROM Person") suspend fun clearPeople()
    @Query("DELETE FROM Category") suspend fun clearCategories()
    @Query("DELETE FROM ChangeLog") suspend fun clearChanges()
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun putEntries(list: List<Entry>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun putPeople(list: List<Person>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun putCategories(list: List<Category>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun putChanges(list: List<ChangeLog>)

    @Query("SELECT * FROM Attachment ORDER BY addedAt, id") fun attachments(): Flow<List<Attachment>>
    @Query("SELECT * FROM Attachment") suspend fun allAttachments(): List<Attachment>
    @Query("SELECT * FROM Attachment WHERE id = :id") suspend fun attachment(id: Long): Attachment?
    @Insert suspend fun insertAttachment(a: Attachment): Long
    @Query("DELETE FROM Attachment WHERE id = :id") suspend fun deleteAttachment(id: Long)
    @Query("DELETE FROM Attachment") suspend fun clearAttachments()
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun putAttachments(list: List<Attachment>)
    @Query("SELECT * FROM Attachment WHERE entryId IN (SELECT id FROM Entry WHERE profileId = :id)") suspend fun attachmentsOf(id: Long): List<Attachment>
    @Query("DELETE FROM Attachment WHERE entryId IN (SELECT id FROM Entry WHERE profileId = :id)") suspend fun dropAttachmentsOf(id: Long)
}

/**
 * Version 2 added profile details (logo, contact, payment, wording) and entry photos.
 * Existing data is kept: new profile columns start blank and there are no photos yet.
 */
val MIGRATION_1_2 = object : Migration(1, 2) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE `Profile` ADD COLUMN `logo` TEXT")
        for (column in listOf("contact", "payment", "invoiceNote", "friendlyTemplate")) {
            db.execSQL("ALTER TABLE `Profile` ADD COLUMN `$column` TEXT NOT NULL DEFAULT ''")
        }
        db.execSQL(
            "CREATE TABLE IF NOT EXISTS `Attachment` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, " +
                "`entryId` INTEGER NOT NULL, `file` TEXT NOT NULL, `addedAt` INTEGER NOT NULL)",
        )
        db.execSQL("CREATE INDEX IF NOT EXISTS `index_Attachment_entryId` ON `Attachment` (`entryId`)")
    }
}

@Database(
    entities = [Profile::class, Entry::class, Person::class, Category::class, ChangeLog::class, Attachment::class],
    version = 2,
    exportSchema = false,
)
abstract class TrailDb : RoomDatabase() {
    abstract fun dao(): TrailDao

    companion object {
        fun open(context: Context): TrailDb =
            Room.databaseBuilder(context.applicationContext, TrailDb::class.java, "trail.db")
                .addMigrations(MIGRATION_1_2)
                .build()
    }
}
