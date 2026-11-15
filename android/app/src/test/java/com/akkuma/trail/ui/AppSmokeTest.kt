package com.akkuma.trail.ui

import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Drives the real app end to end (database included) the way a person would, and saves a
 * screenshot of each screen to build/screens. This is the closest thing to running it on a phone.
 */
// Disabled for now: under Robolectric the run stalls when a dialog containing a text field is open.
@org.junit.Ignore("Stalls under Robolectric when a text-field dialog is open")
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w411dp-h891dp-mdpi")
class AppSmokeTest {
    @get:Rule val rule = createAndroidComposeRule<MainActivity>()

    // The clock is stepped by hand: a blinking text cursor inside a dialog is an endless
    // animation, and with auto-advance on the test would wait for it forever.
    @org.junit.Before fun manualClock() { rule.mainClock.autoAdvance = false }

    private fun settle() = repeat(4) { rule.mainClock.advanceTimeBy(200); rule.waitForIdle() }

    private fun shot(name: String) {
        settle()
        rule.onAllNodes(isRoot()).onLast().captureRoboImage("build/screens/$name.png")
    }

    private fun text(t: String) = rule.onNodeWithText(t)
    private fun wait(t: String) {
        // Database work finishes on a background thread, so give it real time between clock steps.
        val deadline = System.currentTimeMillis() + 10_000
        while (rule.onAllNodesWithText(t, substring = true).fetchSemanticsNodes().isEmpty()) {
            check(System.currentTimeMillis() < deadline) { "Never saw \"$t\" on screen" }
            Thread.sleep(20)
            settle()
        }
        settle()
    }

    private fun SemanticsNodeInteraction.tap() = performClick().also { settle() }
    private fun SemanticsNodeInteraction.type(t: String) = performTextInput(t).also { settle() }
    private fun SemanticsNodeInteraction.retype(t: String) = performTextReplacement(t).also { settle() }

    private fun addEntry(type: String, amount: String, currency: String? = null, rate: String? = null, person: String? = null, note: String? = null) {
        rule.onNodeWithContentDescription("Add entry").tap()
        wait("New entry")
        text(type).tap()
        if (currency != null) {
            text("Currency").tap()
            rule.onNodeWithText(currency, substring = true).tap()
        }
        text("Amount").type(amount)
        if (rate != null) rule.onNode(hasText("Rate:", substring = true)).retype(rate)
        if (person != null) {
            text("Person").tap()
            text("New person").type(person)
            text("Add").tap()
        }
        if (note != null) text("Note (optional)").performScrollTo().type(note)
    }

    private fun save() {
        text("Save").performScrollTo().assertIsEnabled().tap()
        wait("Balance")
    }

    @Test fun recordConvertLendAndBacktrack() {
        // First run: choose LKR as the main currency.
        wait("Welcome to Trail")
        text("Main currency").tap()
        rule.onNodeWithText("LKR", substring = true).tap()
        shot("00-first-run")
        text("Continue").tap()

        // Income in LKR.
        addEntry("Income", "30000", note = "Salary")
        save()
        text("LKR 30,000.00").assertIsDisplayed()

        // Lend USD 100 at a typed rate of 300: balance drops by LKR 30,000.
        addEntry("Lent", "100", currency = "USD", rate = "300", person = "Ravi", note = "Loan")
        text("= LKR 30,000.00").assertIsDisplayed()
        shot("02-new-entry-usd")
        save()
        text("LKR 0.00").assertIsDisplayed()

        // An invalid amount keeps Save disabled.
        rule.onNodeWithContentDescription("Add entry").tap()
        wait("New entry")
        text("Amount").type("12.345")
        text("Save").performScrollTo().assertIsNotEnabled()
        text("Amount").retype("180")
        text("Note (optional)").performScrollTo().type("Lunch")
        save()
        text("LKR -180.00").assertIsDisplayed()
        shot("01-home")

        // Part repayment in USD: Ravi then owes USD 60.
        text("People").tap()
        text("Owes you USD 100.00").assertIsDisplayed()
        text("Ravi").tap()
        text("Got back").tap()
        wait("New entry")
        text("Amount").type("40")
        rule.onNode(hasText("Rate:", substring = true)).retype("310")
        text("Save").performScrollTo().tap()
        wait("Owes you USD 60.00")
        shot("04-person")
        rule.onNodeWithContentDescription("Back").tap()
        shot("03-people")

        // Backtrack: edit the lunch entry and see the change in its history.
        text("History").tap()
        shot("05-history")
        text("Expense", ).tap()
        rule.onNodeWithText("Lunch", substring = true).tap()
        rule.onNodeWithContentDescription("Edit").tap()
        wait("Edit entry")
        text("Amount").retype("250")
        text("Save changes").performScrollTo().tap()
        wait("Edit history")
        text("Amount: LKR 180.00 → LKR 250.00").performScrollTo().assertIsDisplayed()
        shot("06-entry-history")

        // Delete it, find it in Trash, restore it.
        rule.onNodeWithContentDescription("Delete").tap()
        text("Delete").tap()
        wait("No entries match")
        text("Home").tap()
        text("LKR 12,400.00").assertIsDisplayed()
        rule.onNodeWithContentDescription("Settings").tap()
        shot("09-settings")
        text("Trash").tap()
        rule.onNodeWithText("Lunch", substring = true).tap()
        rule.onNodeWithContentDescription("Restore").tap()
        wait("Restored from Trash")
        rule.onNodeWithContentDescription("Back").tap()
        rule.onNodeWithContentDescription("Back").tap()
        rule.onNodeWithContentDescription("Back").tap()
        text("LKR 12,150.00").assertIsDisplayed()

        text("Reports").tap()
        shot("07-reports")
        text("Home").tap()
        rule.onNodeWithContentDescription("Currency converter").tap()
        text("Amount").type("250")
        rule.onNode(hasText("Rate:", substring = true)).retype("300.5")
        text("LKR 75,125.00").assertIsDisplayed()
        shot("08-converter")
    }
}
