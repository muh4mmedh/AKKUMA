package com.akkuma.trail.ui

import android.graphics.Bitmap
import android.graphics.Color as AndroidColor
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Send
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import com.akkuma.trail.domain.Entry
import com.akkuma.trail.domain.EntryFilter
import com.akkuma.trail.domain.buildInvoice
import com.akkuma.trail.domain.formatAmount
import com.akkuma.trail.domain.friendlyMessage
import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Turns each page of a PDF into a picture for showing in the app. */
private fun renderPages(pdf: File, widthPx: Int): List<ImageBitmap> =
    ParcelFileDescriptor.open(pdf, ParcelFileDescriptor.MODE_READ_ONLY).use { fd ->
        PdfRenderer(fd).use { renderer ->
            (0 until renderer.pageCount).map { i ->
                renderer.openPage(i).use { page ->
                    val bitmap = Bitmap.createBitmap(widthPx, widthPx * page.height / page.width, Bitmap.Config.ARGB_8888)
                    bitmap.eraseColor(AndroidColor.WHITE)
                    page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                    bitmap.asImageBitmap()
                }
            }
        }
    }

/**
 * Asking someone to pay back what they owe, in one of the profile's two styles: a friendly
 * message, or a formal invoice (PDF). Both go out through the phone's share sheet.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RequestScreen(state: UiState, vm: MainViewModel, nav: Nav, personId: Long) {
    val profile = state.profile
    val person = state.people.find { it.id == personId }
    if (profile == null || person == null) {
        SubScreen("Ask for payment", nav::back) { }
        return
    }
    val context = LocalContext.current
    val entries: List<Entry> = EntryFilter(personId = personId).apply(state.live, state.personNames, state.categoryNames)
    val invoice = remember(entries, profile, state.ratesAt) {
        buildInvoice(profile, personId, person.name, entries, state::rateToHome, System.currentTimeMillis())
    }
    var tab by rememberSaveable { mutableIntStateOf(0) }

    SubScreen("Ask ${person.name} for payment", nav::back) { padding ->
        Column(Modifier.fillMaxSize().padding(padding).imePadding()) {
            SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
                listOf("Friendly message", "Invoice").forEachIndexed { i, label ->
                    SegmentedButton(
                        selected = tab == i, onClick = { tab = i },
                        shape = SegmentedButtonDefaults.itemShape(i, 2),
                        colors = SegmentedButtonDefaults.colors(
                            inactiveContainerColor = glassFill(),
                            activeContainerColor = MaterialTheme.colorScheme.primaryContainer,
                            activeContentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                        ),
                    ) { Text(label) }
                }
            }
            Text(
                "${state.home} ${formatAmount(invoice.total)} outstanding",
                style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(horizontal = 28.dp, vertical = 12.dp),
            )
            if (tab == 0) FriendlyTab(friendlyMessage(invoice), nav, profile.id)
            else InvoiceTab(invoice, vm, nav)
        }
    }
}

@Composable
private fun ColumnScope.FriendlyTab(start: String, nav: Nav, profileId: Long) {
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current
    var text by remember(start) { mutableStateOf(start) }
    Column(
        Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        OutlinedTextField(
            text, { text = it }, minLines = 6, label = { Text("Message") },
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
            modifier = Modifier.fillMaxWidth(),
        )
        Text(
            "You can change it here before sending. The standard wording for this profile is in its details.",
            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        TextButton(onClick = { nav.go("profile/$profileId") }, contentPadding = PaddingValues(0.dp)) { Text("Edit standard wording") }
    }
    Row(Modifier.fillMaxWidth().padding(16.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        OutlinedButton(onClick = { clipboard.setText(AnnotatedString(text)) }, modifier = Modifier.weight(1f).height(52.dp)) {
            Icon(Icons.Filled.ContentCopy, null, Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text("Copy")
        }
        Button(onClick = { shareText(context, text, "Send reminder") }, modifier = Modifier.weight(1f).height(52.dp)) {
            Icon(Icons.Filled.Send, null, Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text("Send", fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
private fun ColumnScope.InvoiceTab(invoice: com.akkuma.trail.domain.Invoice, vm: MainViewModel, nav: Nav) {
    val context = LocalContext.current
    val file = remember(invoice.number) { File(sharedDir(context), "${invoice.number}.pdf") }
    var pages by remember { mutableStateOf<List<ImageBitmap>?>(null) }
    var failed by remember { mutableStateOf(false) }
    LaunchedEffect(invoice) {
        pages = null
        val result = withContext(Dispatchers.IO) {
            runCatching {
                writeInvoicePdf(invoice, invoice.profile.logo?.let(vm.images::file), file)
                renderPages(file, 1240)
            }.getOrNull()
        }
        failed = result == null
        pages = result
    }
    val missing = listOfNotNull(
        "your image".takeIf { invoice.profile.logo == null },
        "contact details".takeIf { invoice.profile.contact.isBlank() },
        "how to pay you".takeIf { invoice.profile.payment.isBlank() },
    )

    Column(
        Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        if (missing.isNotEmpty()) {
            Block {
                Column(Modifier.padding(16.dp)) {
                    Text(
                        "Add ${missing.joinToString(", ")} to make the invoice complete.",
                        style = MaterialTheme.typography.bodyMedium,
                    )
                    TextButton(onClick = { nav.go("profile/${invoice.profile.id}") }, contentPadding = PaddingValues(0.dp)) {
                        Text("Edit invoice details")
                    }
                }
            }
        }
        when {
            failed -> Text("Could not make the invoice.", color = MaterialTheme.colorScheme.error)
            pages == null -> Box(Modifier.fillMaxWidth().height(320.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
            else -> pages!!.forEach { page ->
                Image(
                    page, "Invoice page", contentScale = ContentScale.FillWidth,
                    modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(Color.White),
                )
            }
        }
        if (missing.isEmpty()) {
            TextButton(onClick = { nav.go("profile/${invoice.profile.id}") }, contentPadding = PaddingValues(0.dp)) {
                Text("Edit invoice details")
            }
        }
    }
    Button(
        enabled = pages != null,
        onClick = {
            shareFile(
                context, file, "application/pdf",
                text = "Hi ${invoice.personName}, please find invoice ${invoice.number} for " +
                    "${invoice.currency} ${formatAmount(invoice.total)} attached. Thank you!",
                title = "Send invoice",
            )
        },
        modifier = Modifier.fillMaxWidth().padding(16.dp).height(52.dp),
    ) {
        Icon(Icons.Filled.Send, null, Modifier.size(18.dp))
        Spacer(Modifier.width(8.dp))
        Text("Send invoice (PDF)", fontWeight = FontWeight.SemiBold)
    }
}
