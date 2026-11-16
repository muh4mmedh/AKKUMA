package com.akkuma.trail.ui

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import androidx.test.core.app.ApplicationProvider
import com.akkuma.trail.data.Repository
import com.akkuma.trail.domain.Entry
import com.akkuma.trail.domain.EntryType
import com.akkuma.trail.domain.convert
import com.github.takahirom.roborazzi.captureRoboImage
import java.time.LocalDate
import java.time.ZoneId
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Runs the real app (database included) on the JVM, checks the numbers a person would see,
 * and saves a screenshot of each screen to build/screens for design review.
 *
 * Dialogs that contain a text field are not opened here: Robolectric never settles while one
 * is showing at phone screen sizes. Those are exercised on an emulator instead.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w411dp-h891dp-xhdpi")
open class AppSmokeTest {
    // Runs before the activity starts, so each test opens a fresh database.
    @get:Rule(order = 0) val freshDb = object : org.junit.rules.ExternalResource() {
        override fun before() {
            val context = ApplicationProvider.getApplicationContext<android.content.Context>()
            Repository.resetForTests()
            context.deleteDatabase("trail.db")
            context.getSharedPreferences("trail", 0).edit().clear().putString("theme", theme).commit()
        }
    }
    @get:Rule(order = 1) val rule = createAndroidComposeRule<MainActivity>()
    protected open val prefix = ""
    protected open val theme = "dark"

    private fun shot(name: String) {
        rule.waitForIdle()
        rule.onAllNodes(isRoot()).onLast().captureRoboImage("build/screens/$prefix$name.png")
    }

    private fun text(t: String) = rule.onNodeWithText(t)
    private fun wait(t: String) = try {
        rule.waitUntil(10_000) { rule.onAllNodesWithText(t, substring = true).fetchSemanticsNodes().isNotEmpty() }
    } catch (e: Throwable) {
        shot("failed-waiting")
        throw AssertionError("Never saw \"$t\" on screen; see ${prefix}failed-waiting.png", e)
    }
    private fun back() = rule.onNodeWithContentDescription("Back").performClick()

    private val zone = ZoneId.systemDefault()
    private fun daysAgo(n: Long, hour: Int = 12) = LocalDate.now(zone).minusDays(n).atTime(hour, 30).atZone(zone).toInstant().toEpochMilli()

    /** Two profiles with a realistic month of entries, written straight to the database. */
    private fun seed() = runBlocking {
        val repo = Repository.get(ApplicationProvider.getApplicationContext())
        val business = repo.addProfile("Business", "USD", 1)
        repo.saveEntry(Entry(type = EntryType.INCOME, amount = 250000, currency = "USD", rate = 1.0, homeAmount = 250000, date = daysAgo(3), note = "Invoice 1042", profileId = business))
        repo.saveEntry(Entry(type = EntryType.EXPENSE, amount = 4900, currency = "USD", rate = 1.0, homeAmount = 4900, date = daysAgo(1), note = "Hosting", profileId = business))

        val p = repo.addProfile("Personal", "LKR", 0)
        val cat = repo.categories.first().filter { it.profileId == p }.associate { it.name to it.id }
        val ravi = repo.addPerson("Ravi", p)
        val nimal = repo.addPerson("Nimal", p)
        fun lkr(type: EntryType, amount: Long, days: Long, note: String, category: String? = null, person: Long? = null, due: Long? = null) =
            Entry(type = type, amount = amount, currency = "LKR", rate = 1.0, homeAmount = amount, date = daysAgo(days), categoryId = cat[category], personId = person, dueDate = due, note = note, profileId = p)
        fun usd(type: EntryType, amount: Long, rate: Double, days: Long, note: String, category: String? = null, person: Long? = null) =
            Entry(type = type, amount = amount, currency = "USD", rate = rate, homeAmount = convert(amount, rate)!!, date = daysAgo(days), categoryId = cat[category], personId = person, note = note, profileId = p)
        listOf(
            lkr(EntryType.INCOME, 18500000, 6, "November salary", "Salary"),
            usd(EntryType.INCOME, 40000, 301.25, 5, "Freelance design", "Other"),
            lkr(EntryType.EXPENSE, 4500000, 5, "Rent", "Bills"),
            lkr(EntryType.EXPENSE, 865000, 4, "Electricity and water", "Bills"),
            lkr(EntryType.EXPENSE, 1240000, 4, "Keells weekly shop", "Food"),
            usd(EntryType.LENT, 10000, 300.0, 3, "For laptop repair", person = ravi),
            lkr(EntryType.EXPENSE, 320000, 3, "Fuel", "Transport"),
            lkr(EntryType.BORROWED, 1500000, 2, "Short on rent", person = nimal, due = daysAgo(-10)),
            lkr(EntryType.EXPENSE, 289000, 2, "Pharmacy", "Health"),
            usd(EntryType.GOT_BACK, 4000, 302.5, 1, "Part payment", person = ravi),
            lkr(EntryType.EXPENSE, 675000, 1, "Shoes", "Shopping"),
            lkr(EntryType.EXPENSE, 18000, 0, "Lunch", "Food"),
        ).forEach { repo.saveEntry(it) }
    }

    @Test fun everyScreenShowsTheRightNumbers() {
        wait("Welcome to Trail")
        shot("00-welcome")
        seed()
        // 185,000 + 120,500 - 45,000 - 8,650 - 12,400 - 30,000 - 3,200 + 15,000 - 2,890 + 12,100 - 6,750 - 180
        wait("LKR 223,530.00")
        // Ravi still owes USD 60; its LKR value depends on the rate of the day, so only the "about" mark is checked.
        rule.onNodeWithText("≈ LKR", substring = true).assertIsDisplayed()
        shot("01-home")

        rule.onNodeWithContentDescription("Switch profile").performClick()
        wait("Add or manage profiles")
        shot("02-profile-switcher")
        text("Add or manage profiles").performClick()
        wait("Each profile is a separate ledger")
        text("USD 2,451.00 · 2 entries").assertIsDisplayed()
        shot("03-profiles")
        back()

        text("History").performClick()
        text("Bal 223,530.00").assertIsDisplayed()
        shot("04-history")
        rule.onAllNodesWithText("Expense").onFirst().performClick()
        wait("net LKR -79,070.00")
        shot("05-history-filtered")

        // Edit an entry (no dialogs involved) and see the change recorded.
        rule.onNodeWithText("Lunch", substring = true).performClick()
        rule.onNodeWithContentDescription("Edit").performClick()
        wait("Edit entry")
        text("Amount").performTextReplacement("250")
        shot("06-edit-entry")
        text("Save changes").performScrollTo().performClick()
        wait("Edit history")
        text("Amount: LKR 180.00 → LKR 250.00").performScrollTo().assertIsDisplayed()
        shot("07-entry-history")

        // Delete it: the balance loses the expense; restore it from Trash: it comes back.
        rule.onNodeWithContentDescription("Delete").performClick()
        text("Delete").performClick()
        wait("net LKR -78,890.00")
        text("Home").performClick()
        text("LKR 223,710.00").assertIsDisplayed()
        rule.onNodeWithContentDescription("Settings").performClick()
        shot("11-settings")
        text("Trash").performClick()
        rule.onNodeWithText("Lunch", substring = true).performClick()
        rule.onNodeWithContentDescription("Restore").performClick()
        wait("Restored from Trash")
        back(); back(); back()
        text("LKR 223,460.00").assertIsDisplayed() // restored with its edited amount of 250

        text("People").performClick()
        // One figure per person, in the main currency.
        rule.onNodeWithText("Owes you LKR", substring = true).assertIsDisplayed()
        text("You owe LKR 15,000.00").assertIsDisplayed()
        shot("08-people")
        text("Ravi").performClick()
        wait("Balance with Ravi")
        text("Converted to LKR at today's rate").assertIsDisplayed()
        shot("09-person")
        text("Ask for payment").performClick()
        wait("Ask Ravi for payment")
        rule.onNodeWithText("Hi Ravi!", substring = true).assertIsDisplayed()
        shot("14-request-friendly")
        back()
        wait("Balance with Ravi")
        text("Got back").performClick()
        wait("New entry")
        text("USD").assertIsDisplayed() // repayment defaults to the currency Ravi owes in
        text("Amount").performTextInput("60")
        shot("12-new-entry-usd")
        text("Save").performScrollTo().performClick()
        wait("All settled")
        back()

        text("Reports").performClick()
        shot("10-reports")
        text("Home").performClick()
        rule.onNodeWithContentDescription("Currency converter").performClick()
        text("Amount in USD").performTextInput("250")
        rule.onNodeWithText("Rate:", substring = true).performTextReplacement("300.5")
        text("LKR 75,125.00").assertIsDisplayed()
        shot("13-converter")
    }
}

/** The same walk-through with the light theme chosen, for the second set of screenshots. */
class AppSmokeLightTest : AppSmokeTest() {
    override val prefix = "light-"
    override val theme = "light"
}
