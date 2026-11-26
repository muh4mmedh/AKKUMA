package com.akkuma.trail.ui

import android.content.Context
import android.os.Bundle
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import android.print.PageRange
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import android.print.PrintManager
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.akkuma.trail.domain.OwedReport
import com.akkuma.trail.domain.formatAmount
import com.akkuma.trail.domain.owedReport
import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

fun UiState.owedReport(now: Long = System.currentTimeMillis()): OwedReport? = profile?.let { p ->
    owedReport(p, personNames, live, pools.map { poolSummary(it) }, ::toHome, ::rateToHome, now)
}

/** Hands a finished PDF to Android's print screen, which can also save it as a PDF. */
fun printPdf(context: Context, file: File, jobName: String) {
    val adapter = object : PrintDocumentAdapter() {
        override fun onLayout(old: PrintAttributes?, new: PrintAttributes?, cancel: CancellationSignal?, callback: LayoutResultCallback, extras: Bundle?) {
            if (cancel?.isCanceled == true) return callback.onLayoutCancelled()
            callback.onLayoutFinished(PrintDocumentInfo.Builder(file.name).setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT).build(), true)
        }

        override fun onWrite(pages: Array<out PageRange>?, dest: ParcelFileDescriptor, cancel: CancellationSignal?, callback: WriteResultCallback) {
            runCatching {
                file.inputStream().use { input -> ParcelFileDescriptor.AutoCloseOutputStream(dest).use { input.copyTo(it) } }
            }.fold({ callback.onWriteFinished(arrayOf(PageRange.ALL_PAGES)) }, { callback.onWriteFailed(it.message) })
        }
    }
    (context.getSystemService(Context.PRINT_SERVICE) as PrintManager).print(jobName, adapter, null)
}

/**
 * Everyone who has to give you money, grouped by what for: loans, then each collection.
 * Printable, and shareable as a PDF.
 */
@Composable
fun OwedScreen(state: UiState, vm: MainViewModel, nav: Nav) {
    val report = state.owedReport() ?: return SubScreen("Money to collect", nav::back) { }
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    fun withPdf(use: (File) -> Unit) = scope.launch {
        val file = File(sharedDir(context), "Money-to-collect-${report.profile.name.replace(Regex("[^\\w-]+"), "-")}.pdf")
        val ok = withContext(Dispatchers.IO) {
            runCatching { writeOwedPdf(report, report.profile.logo?.let(vm.images::file), file) }.isSuccess
        }
        if (ok) use(file) else vm.message.value = "Could not make the PDF"
    }

    SubScreen(
        "Money to collect", nav::back,
        actions = {
            IconButton(onClick = { withPdf { shareFile(context, it, "application/pdf", title = "Share list") } }) { Icon(Icons.Filled.Share, "Share as PDF") }
            IconButton(onClick = { withPdf { printPdf(context, it, "Money to collect") } }) { Icon(Icons.Filled.Print, "Print") }
        },
    ) { padding ->
        LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(bottom = 32.dp)) {
            item {
                Block {
                    Column(Modifier.padding(20.dp)) {
                        Text("Total to collect", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Spacer(Modifier.height(4.dp))
                        MoneyText(formatAmount(report.total), MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.SemiBold), moneyIn(), currency = state.home)
                        Text(
                            "from ${report.people} ${if (report.people == 1) "person" else "people"}",
                            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        Spacer(Modifier.height(16.dp))
                        Button(
                            enabled = report.groups.isNotEmpty(),
                            onClick = { withPdf { printPdf(context, it, "Money to collect") } },
                            modifier = Modifier.fillMaxWidth().height(48.dp),
                        ) {
                            Icon(Icons.Filled.Print, null, Modifier.size(18.dp))
                            Spacer(Modifier.width(8.dp))
                            Text("Print or save as PDF", fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
            if (report.groups.isEmpty()) item { EmptyHint("Nobody owes you anything right now.") }
            report.groups.forEach { g ->
                item(key = "g-${g.title}") {
                    Row(Modifier.fillMaxWidth().padding(end = 28.dp), verticalAlignment = Alignment.CenterVertically) {
                        SectionTitle(g.title, Modifier.weight(1f))
                        Text(formatAmount(g.total), style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 14.dp))
                    }
                }
                itemsIndexed(g.lines, key = { _, l -> "${g.title}-${l.personId}" }) { i, line ->
                    GroupItem(i, g.lines.size) {
                        Row(
                            Modifier.fillMaxWidth().clickable { nav.go("person/${line.personId}") }.padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Initial(line.name)
                            Spacer(Modifier.width(14.dp))
                            Column(Modifier.weight(1f)) {
                                Text(line.name, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                if (line.detail.isNotEmpty()) Text(line.detail, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            MoneyText(formatAmount(line.amount), MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold), moneyIn())
                        }
                    }
                }
            }
            if (report.rates.isNotEmpty()) item {
                Text(
                    "Loans in other currencies converted at today's rates: ${report.rates.joinToString(", ")}",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(horizontal = 28.dp, vertical = 16.dp),
                )
            }
        }
    }
}
