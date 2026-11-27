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
import com.akkuma.trail.domain.Account
import com.akkuma.trail.domain.Attachment
import com.akkuma.trail.domain.Category
import com.akkuma.trail.domain.ChangeLog
import com.akkuma.trail.domain.Entry
import com.akkuma.trail.domain.Person
import com.akkuma.trail.domain.Pool
import com.akkuma.trail.domain.PoolMember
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

    @Query("SELECT * FROM Pool ORDER BY createdAt DESC, id DESC") fun pools(): Flow<List<Pool>>
    @Query("SELECT * FROM PoolMember ORDER BY id") fun poolMembers(): Flow<List<PoolMember>>
    @Query("SELECT * FROM Pool") suspend fun allPools(): List<Pool>
    @Query("SELECT * FROM PoolMember") suspend fun allPoolMembers(): List<PoolMember>
    @Insert suspend fun insertPool(pool: Pool): Long
    @Update suspend fun updatePool(pool: Pool)
    @Query("DELETE FROM Pool WHERE id = :id") suspend fun deletePool(id: Long)
    @Insert suspend fun insertPoolMember(member: PoolMember): Long
    @Update suspend fun updatePoolMember(member: PoolMember)
    @Query("DELETE FROM PoolMember WHERE id = :id") suspend fun deletePoolMember(id: Long)
    @Query("DELETE FROM PoolMember WHERE poolId = :poolId") suspend fun deleteMembersOf(poolId: Long)
    @Query("SELECT COUNT(*) FROM Entry WHERE poolId = :poolId") suspend fun entriesInPool(poolId: Long): Int
    @Query("DELETE FROM Pool") suspend fun clearPools()
    @Query("DELETE FROM PoolMember") suspend fun clearPoolMembers()
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun putPools(list: List<Pool>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun putPoolMembers(list: List<PoolMember>)
    @Query("DELETE FROM PoolMember WHERE poolId IN (SELECT id FROM Pool WHERE profileId = :id)") suspend fun dropPoolMembersOf(id: Long)
    @Query("DELETE FROM Pool WHERE profileId = :id") suspend fun dropPoolsOf(id: Long)

    @Query("SELECT * FROM Account ORDER BY id") fun accounts(): Flow<List<Account>>
    @Query("SELECT * FROM Account") suspend fun allAccounts(): List<Account>
    @Insert suspend fun insertAccount(a: Account): Long
    @Update suspend fun updateAccount(a: Account)
    @Query("DELETE FROM Account WHERE id = :id") suspend fun deleteAccount(id: Long)
    @Query("SELECT COUNT(*) FROM Entry WHERE accountId = :id OR toAccountId = :id") suspend fun entriesInAccount(id: Long): Int
    @Query("DELETE FROM Account") suspend fun clearAccounts()
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun putAccounts(list: List<Account>)
    @Query("DELETE FROM Account WHERE profileId = :id") suspend fun dropAccountsOf(id: Long)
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

/** Version 3 added collections (pools of money from several people) and an entry's link to one. */
val MIGRATION_2_3 = object : Migration(2, 3) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE `Entry` ADD COLUMN `poolId` INTEGER")
        db.execSQL(
            "CREATE TABLE IF NOT EXISTS `Pool` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `profileId` INTEGER NOT NULL, " +
                "`name` TEXT NOT NULL, `share` INTEGER NOT NULL, `note` TEXT NOT NULL, `createdAt` INTEGER NOT NULL, `closed` INTEGER NOT NULL)",
        )
        db.execSQL("CREATE INDEX IF NOT EXISTS `index_Pool_profileId` ON `Pool` (`profileId`)")
        db.execSQL(
            "CREATE TABLE IF NOT EXISTS `PoolMember` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `poolId` INTEGER NOT NULL, " +
                "`personId` INTEGER NOT NULL, `share` INTEGER NOT NULL)",
        )
        db.execSQL("CREATE INDEX IF NOT EXISTS `index_PoolMember_poolId` ON `PoolMember` (`poolId`)")
    }
}

/** Version 4 remembers how a collection's costs are split when it is settled. */
val MIGRATION_3_4 = object : Migration(3, 4) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE `Pool` ADD COLUMN `split` TEXT NOT NULL DEFAULT 'EQUAL'")
        db.execSQL("ALTER TABLE `Pool` ADD COLUMN `includeMe` INTEGER NOT NULL DEFAULT 0")
    }
}

/** Version 5 added accounts (cash, banks, cards) and an entry's account(s). */
val MIGRATION_4_5 = object : Migration(4, 5) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE `Entry` ADD COLUMN `accountId` INTEGER")
        db.execSQL("ALTER TABLE `Entry` ADD COLUMN `toAccountId` INTEGER")
        db.execSQL(
            "CREATE TABLE IF NOT EXISTS `Account` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `profileId` INTEGER NOT NULL, " +
                "`name` TEXT NOT NULL, `kind` TEXT NOT NULL, `opening` INTEGER NOT NULL, `archived` INTEGER NOT NULL)",
        )
        db.execSQL("CREATE INDEX IF NOT EXISTS `index_Account_profileId` ON `Account` (`profileId`)")
    }
}

@Database(
    entities = [Profile::class, Entry::class, Person::class, Category::class, ChangeLog::class, Attachment::class, Pool::class, PoolMember::class, Account::class],
    version = 5,
    exportSchema = false,
)
abstract class TrailDb : RoomDatabase() {
    abstract fun dao(): TrailDao

    companion object {
        fun open(context: Context): TrailDb =
            Room.databaseBuilder(context.applicationContext, TrailDb::class.java, "trail.db")
                .addMigrations(MIGRATION_1_2, MIGRATION_2_3, MIGRATION_3_4, MIGRATION_4_5)
                .build()
    }
}
