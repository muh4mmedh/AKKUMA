package com.akkuma.trail.data

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import androidx.test.core.app.ApplicationProvider
import com.akkuma.trail.domain.Entry
import com.akkuma.trail.domain.EntryType
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class StorageTest {
    private val context: Context = ApplicationProvider.getApplicationContext()

    @Before fun fresh() {
        Repository.resetForTests()
        context.deleteDatabase("trail.db")
    }

    @After fun close() = Repository.resetForTests()

    /** The exact tables the first released version created. */
    private val version1 = listOf(
        "CREATE TABLE IF NOT EXISTS `Profile` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `name` TEXT NOT NULL, `homeCurrency` TEXT NOT NULL, `color` INTEGER NOT NULL, `archived` INTEGER NOT NULL)",
        "CREATE TABLE IF NOT EXISTS `Entry` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `type` TEXT NOT NULL, `amount` INTEGER NOT NULL, `currency` TEXT NOT NULL, `rate` REAL NOT NULL, `homeAmount` INTEGER NOT NULL, `date` INTEGER NOT NULL, `categoryId` INTEGER, `personId` INTEGER, `dueDate` INTEGER, `paidVia` TEXT NOT NULL, `note` TEXT NOT NULL, `deletedAt` INTEGER, `profileId` INTEGER NOT NULL)",
        "CREATE TABLE IF NOT EXISTS `Person` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `name` TEXT NOT NULL, `archived` INTEGER NOT NULL, `profileId` INTEGER NOT NULL)",
        "CREATE TABLE IF NOT EXISTS `Category` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `name` TEXT NOT NULL, `archived` INTEGER NOT NULL, `profileId` INTEGER NOT NULL)",
        "CREATE TABLE IF NOT EXISTS `ChangeLog` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `entryId` INTEGER NOT NULL, `at` INTEGER NOT NULL, `action` TEXT NOT NULL, `before` TEXT, `after` TEXT)",
        "CREATE INDEX IF NOT EXISTS `index_ChangeLog_entryId` ON `ChangeLog` (`entryId`)",
        "CREATE TABLE IF NOT EXISTS room_master_table (id INTEGER PRIMARY KEY,identity_hash TEXT)",
        "INSERT OR REPLACE INTO room_master_table (id,identity_hash) VALUES(42, '78592543420babb14fce415fcc185054')",
        "INSERT INTO Profile (id, name, homeCurrency, color, archived) VALUES (1, 'Personal', 'LKR', 0, 0)",
        "INSERT INTO Entry (id, type, amount, currency, rate, homeAmount, date, paidVia, note, profileId) VALUES (5, 'INCOME', 18500000, 'LKR', 1.0, 18500000, 1000, '', 'Salary', 1)",
    )

    @Test fun upgradingFromTheFirstVersionKeepsEverything() = runBlocking {
        val file = context.getDatabasePath("trail.db").apply { parentFile!!.mkdirs() }
        SQLiteDatabase.openOrCreateDatabase(file, null).use { db ->
            version1.forEach(db::execSQL)
            db.version = 1
        }
        val repo = Repository.get(context)
        val profile = repo.profiles.first().single()
        assertEquals("Personal", profile.name)
        assertNull(profile.logo)
        assertEquals("", profile.contact)
        assertEquals("Salary", repo.entries.first().single().note)
        assertNull(repo.entries.first().single().poolId)
        // The tables added since work straight away.
        repo.saveEntry(repo.entries.first().single(), addPhotos = listOf("a.jpg"))
        assertEquals(listOf("a.jpg"), repo.attachments.first().map { it.file })
        repo.addPool(1, "Trip", 100, listOf(1))
        assertEquals("Trip", repo.pools.first().single().name)
        assertEquals("EQUAL", repo.pools.first().single().split)
        repo.addAccount(com.akkuma.trail.domain.Account(profileId = 1, name = "Cash", opening = 5000))
        assertEquals(5000L, repo.accounts.first().single().opening)
        assertNull(repo.entries.first().single().accountId)
    }

    @Test fun photosAreLoggedAndTravelInBackups() = runBlocking {
        val repo = Repository.get(context)
        val p = repo.addProfile("Personal", "LKR", 0)
        repo.images.file("receipt.jpg").writeBytes(byteArrayOf(1, 2, 3))
        repo.images.file("logo.png").writeBytes(byteArrayOf(9))
        repo.saveProfile(repo.profiles.first().single().copy(logo = "logo.png", payment = "Bank 123"))
        val id = repo.saveEntry(
            Entry(type = EntryType.EXPENSE, amount = 100, currency = "LKR", rate = 1.0, homeAmount = 100, date = 1, profileId = p),
            addPhotos = listOf("receipt.jpg"),
        )
        assertEquals(listOf("CREATE", "ATTACH").sorted(), repo.changes(id).first().map { it.action }.sorted())

        val ravi = repo.addPerson("Ravi", p)
        val trip = repo.addPool(p, "Trip", 500000, listOf(ravi))
        val sam = repo.addPerson("Sam", p)
        // Paying into a collection adds the payer to it.
        repo.saveEntry(Entry(type = EntryType.COLLECTED, amount = 500000, currency = "LKR", rate = 1.0, homeAmount = 500000, date = 2, personId = sam, poolId = trip, profileId = p))
        assertEquals(listOf(ravi, sam), repo.poolMembers.first().map { it.personId })
        // A collection with payments in it cannot be deleted.
        assertTrue(!repo.deletePool(trip))
        // Changing the share moves people still on the old one.
        repo.savePoolMember(repo.poolMembers.first().first { it.personId == sam }.copy(share = 300000))
        repo.savePool(repo.pools.first().single().copy(share = 600000))
        assertEquals(listOf(600000L, 300000L), repo.poolMembers.first().map { it.share })

        val cash = repo.addAccount(com.akkuma.trail.domain.Account(profileId = p, name = "Cash", opening = 100))
        assertTrue(repo.deleteAccount(cash)) // nothing in it yet, so it can go
        val bank = repo.addAccount(com.akkuma.trail.domain.Account(profileId = p, name = "Bank", opening = 900))
        repo.saveEntry(Entry(type = EntryType.EXPENSE, amount = 5, currency = "LKR", rate = 1.0, homeAmount = 5, date = 3, accountId = bank, profileId = p))
        assertTrue(!repo.deleteAccount(bank))

        val zip = ByteArrayOutputStream().also { repo.exportBackup(it) }.toByteArray()

        // Wipe the photo and change the data, then restore.
        val photo = repo.attachments.first().single()
        repo.saveEntry(repo.entries.first().single { it.id == id }, removePhotos = listOf(photo.id))
        assertTrue(!repo.images.file("receipt.jpg").exists())
        assertTrue(repo.changes(id).first().any { it.action == "DETACH" })

        assertTrue(repo.importBackup(ByteArrayInputStream(zip)).isSuccess)
        assertEquals(listOf("receipt.jpg"), repo.attachments.first().map { it.file })
        assertEquals(listOf<Byte>(1, 2, 3), repo.images.file("receipt.jpg").readBytes().toList())
        assertEquals("Bank 123", repo.profiles.first().single().payment)
        assertEquals("logo.png", repo.profiles.first().single().logo)
        assertEquals("Trip", repo.pools.first().single().name)
        assertEquals(2, repo.poolMembers.first().size)
        assertEquals(listOf("Bank"), repo.accounts.first().map { it.name })
    }

    @Test fun aBrokenBackupChangesNothing() = runBlocking {
        val repo = Repository.get(context)
        repo.addProfile("Personal", "LKR", 0)
        assertTrue(repo.importBackup(ByteArrayInputStream("PK not really a zip".toByteArray())).isFailure)
        assertTrue(repo.importBackup(ByteArrayInputStream("{}".toByteArray())).isFailure)
        assertEquals("Personal", repo.profiles.first().single().name)
    }

    @Test fun firstVersionJsonBackupsStillRestore() = runBlocking {
        val repo = Repository.get(context)
        val old = """{"app":"trail","version":1,"profiles":[{"id":3,"name":"Old","homeCurrency":"USD"}],"entries":[],"people":[],"categories":[],"changes":[]}"""
        assertTrue(repo.importBackup(ByteArrayInputStream(old.toByteArray())).isSuccess)
        assertEquals("Old", repo.profiles.first().single().name)
    }
}

@RunWith(RobolectricTestRunner::class)
@org.robolectric.annotation.GraphicsMode(org.robolectric.annotation.GraphicsMode.Mode.NATIVE)
@Config(sdk = [34])
class ImagesTest {
    @Test fun aPickedPhotoIsCopiedInShrunkAndReadable() = runBlocking {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val big = android.graphics.Bitmap.createBitmap(4000, 3000, android.graphics.Bitmap.Config.ARGB_8888).apply { eraseColor(android.graphics.Color.RED) }
        val source = java.io.File(context.cacheDir, "picked.jpg")
        source.outputStream().use { big.compress(android.graphics.Bitmap.CompressFormat.JPEG, 90, it) }

        val images = Images(context)
        val name = images.importPhoto(android.net.Uri.fromFile(source))!!
        val saved = android.graphics.BitmapFactory.decodeFile(images.file(name).path)
        assertEquals(1600, maxOf(saved.width, saved.height))
        assertEquals(4f / 3f, saved.width.toFloat() / saved.height, 0.01f)

        val logo = images.importLogo(android.net.Uri.fromFile(source))!!
        assertTrue(logo.endsWith(".png"))
        assertEquals(512, android.graphics.BitmapFactory.decodeFile(images.file(logo).path).width)

        assertNull(images.importPhoto(android.net.Uri.fromFile(java.io.File(context.cacheDir, "missing.jpg"))))
    }
}

