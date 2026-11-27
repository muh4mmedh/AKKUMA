package com.akkuma.trail.ui

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import androidx.compose.ui.graphics.toArgb
import com.akkuma.trail.domain.DEFAULT_INVOICE_NOTE
import com.akkuma.trail.domain.Invoice
import com.akkuma.trail.domain.formatAmount
import com.akkuma.trail.domain.formatDate
import java.io.File
import kotlin.math.abs

// A4 in PDF points.
private const val W = 595f
private const val H = 842f
private const val M = 44f
private const val BOTTOM = H - 64f

private val INK = 0xFF111827.toInt()
private val MUTED = 0xFF6B7280.toInt()
private val RULE = 0xFFE5E7EB.toInt()
private val ZEBRA = 0xFFF6F8FB.toInt()

private fun paint(size: Float, color: Int = INK, bold: Boolean = false, align: Paint.Align = Paint.Align.LEFT) =
    Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textSize = size
        this.color = color
        typeface = if (bold) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
        textAlign = align
    }

/** Splits [text] into lines no wider than [width], breaking at spaces (and inside very long words). */
private fun wrap(text: String, p: Paint, width: Float): List<String> = text.split("\n").flatMap { para ->
    val lines = mutableListOf<String>()
    var line = ""
    for (word in para.split(" ")) {
        val candidate = if (line.isEmpty()) word else "$line $word"
        if (p.measureText(candidate) <= width) {
            line = candidate
        } else {
            if (line.isNotEmpty()) lines += line
            var rest = word
            while (p.measureText(rest) > width && rest.length > 1) {
                val n = p.breakText(rest, true, width, null).coerceAtLeast(1)
                lines += rest.take(n)
                rest = rest.drop(n)
            }
            line = rest
        }
    }
    lines + line
}

private fun signed(amount: Long, currency: String) = (if (amount < 0) "- " else "") + "$currency ${formatAmount(abs(amount))}"

private fun loadLogo(file: File?): Bitmap? = file?.takeIf { it.exists() }?.let {
    val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(it.path, o)
    var s = 1
    while (maxOf(o.outWidth, o.outHeight) / (s * 2) >= 300) s *= 2
    BitmapFactory.decodeFile(it.path, BitmapFactory.Options().apply { inSampleSize = s })
}

/**
 * Writes [invoice] as an A4 PDF to [out]: the profile's image, name and contact details at the
 * top, who it is for, one line per outstanding entry, the balance due, and how to pay.
 * Long invoices continue onto more pages with the table heading repeated.
 */
fun writeInvoicePdf(invoice: Invoice, logoFile: File?, out: File) {
    val accentColor = accent(invoice.profile.color).light.toArgb()
    val logo = loadLogo(logoFile)
    val doc = PdfDocument()
    val pages = mutableListOf<PdfDocument.Page>()
    lateinit var page: PdfDocument.Page
    lateinit var c: Canvas
    var y: Float

    val colDate = M + 10f
    val colDesc = M + 92f
    val colAmount = W - M - 120f
    val colHome = W - M - 10f
    val descWidth = colAmount - 110f - colDesc

    fun newPage(): Float {
        page = doc.startPage(PdfDocument.PageInfo.Builder(W.toInt(), H.toInt(), pages.size + 1).create())
        pages += page
        c = page.canvas
        c.drawRect(0f, 0f, W, 8f, Paint().apply { color = accentColor })
        return M
    }

    fun tableHeader(top: Float): Float {
        c.drawRect(M, top, W - M, top + 26f, Paint().apply { color = accentColor; alpha = 26 })
        val p = paint(8.5f, MUTED, bold = true)
        c.drawText("DATE", colDate, top + 17f, p)
        c.drawText("DESCRIPTION", colDesc, top + 17f, p)
        c.drawText("AMOUNT", colAmount, top + 17f, paint(8.5f, MUTED, true, Paint.Align.RIGHT))
        c.drawText("IN ${invoice.currency}", colHome, top + 17f, paint(8.5f, MUTED, true, Paint.Align.RIGHT))
        return top + 26f
    }

    y = newPage() + 6f

    // Header: image and who it is from on the left, the invoice's own details on the right.
    var textLeft = M
    if (logo != null) {
        val r = RectF(M, y, M + 60f, y + 60f)
        c.save()
        c.clipPath(Path().apply { addRoundRect(r, 12f, 12f, Path.Direction.CW) })
        c.drawBitmap(logo, null, r, Paint(Paint.FILTER_BITMAP_FLAG))
        c.restore()
        textLeft = M + 76f
    }
    var left = y + 18f
    c.drawText(invoice.profile.name, textLeft, left, paint(17f, bold = true))
    left += 6f
    val contactPaint = paint(9f, MUTED)
    wrap(invoice.profile.contact, contactPaint, 250f).filter { it.isNotBlank() }.forEach {
        left += 13f
        c.drawText(it, textLeft, left, contactPaint)
    }
    c.drawText("INVOICE", W - M, y + 20f, paint(24f, accentColor, true, Paint.Align.RIGHT))
    val meta = paint(9.5f, MUTED, align = Paint.Align.RIGHT)
    c.drawText("No. ${invoice.number}", W - M, y + 40f, meta)
    c.drawText("Date ${formatDate(invoice.issued)}", W - M, y + 54f, meta)
    y = maxOf(left, y + 60f) + 26f

    c.drawText("BILLED TO", M, y, paint(8.5f, MUTED, bold = true))
    c.drawText(invoice.personName, M, y + 18f, paint(14f, bold = true))
    y += 40f

    y = tableHeader(y)
    val rowText = paint(10f)
    invoice.lines.forEachIndexed { i, line ->
        val desc = wrap(line.description, rowText, descWidth)
        val height = 12f + desc.size * 13f
        if (y + height > BOTTOM) {
            doc.finishPage(page)
            y = tableHeader(newPage() + 10f)
        }
        if (i % 2 == 1) c.drawRect(M, y, W - M, y + height, Paint().apply { color = ZEBRA })
        val base = y + 16f
        c.drawText(formatDate(line.date), colDate, base, paint(9.5f, MUTED))
        desc.forEachIndexed { k, s -> c.drawText(s, colDesc, base + k * 13f, rowText) }
        c.drawText(signed(line.amount, line.currency), colAmount, base, paint(10f, align = Paint.Align.RIGHT))
        c.drawText(line.homeAmount?.let { formatAmount(it) } ?: "no rate", colHome, base, paint(10f, bold = true, align = Paint.Align.RIGHT))
        y += height
    }
    c.drawLine(M, y, W - M, y, Paint().apply { color = RULE; strokeWidth = 1f })

    // What is left goes on one more page if it does not fit under the table.
    val payment = wrap(invoice.profile.payment, paint(10f), W - 2 * M - 20f).filter { it.isNotBlank() }
    val needed = 90f + (if (invoice.rates.isEmpty()) 0f else 18f) + (if (payment.isEmpty()) 0f else 40f + payment.size * 14f) + 40f
    if (y + needed > BOTTOM) {
        doc.finishPage(page)
        y = newPage() + 10f
    }

    y += 18f
    val box = RectF(W - M - 230f, y, W - M, y + 58f)
    c.drawRoundRect(box, 10f, 10f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = accentColor })
    c.drawText("BALANCE DUE", box.left + 16f, box.top + 21f, paint(8.5f, 0xDDFFFFFF.toInt(), bold = true))
    c.drawText("${invoice.currency} ${formatAmount(invoice.total)}", box.left + 16f, box.top + 44f, paint(18f, 0xFFFFFFFF.toInt(), bold = true))
    y = box.bottom
    if (invoice.rates.isNotEmpty()) {
        y += 16f
        c.drawText("Converted at today's rates: ${invoice.rates.joinToString(", ")}", W - M, y, paint(8.5f, MUTED, align = Paint.Align.RIGHT))
    }

    if (payment.isNotEmpty()) {
        y += 34f
        c.drawText("HOW TO PAY", M, y, paint(8.5f, MUTED, bold = true))
        payment.forEach {
            y += 15f
            c.drawText(it, M, y, paint(10f))
        }
    }
    y += 36f
    wrap(invoice.profile.invoiceNote.ifBlank { DEFAULT_INVOICE_NOTE }, paint(11f, accentColor, bold = true), W - 2 * M).forEach {
        c.drawText(it, M, y, paint(11f, accentColor, bold = true))
        y += 15f
    }
    doc.finishPage(page)

    out.outputStream().use { doc.writeTo(it) }
    doc.close()
    logo?.recycle()
}

/**
 * Writes the "money to collect" list as an A4 PDF: the profile's image and name, then one
 * section per group (loans, each collection) with a line per person and a subtotal, and the
 * total to collect at the end.
 */
fun writeOwedPdf(report: com.akkuma.trail.domain.OwedReport, logoFile: File?, out: File) {
    val accentColor = accent(report.profile.color).light.toArgb()
    val logo = loadLogo(logoFile)
    val doc = PdfDocument()
    var pageNo = 0
    lateinit var page: PdfDocument.Page
    lateinit var c: Canvas
    var y = 0f

    fun newPage(): Float {
        pageNo += 1
        page = doc.startPage(PdfDocument.PageInfo.Builder(W.toInt(), H.toInt(), pageNo).create())
        c = page.canvas
        c.drawRect(0f, 0f, W, 8f, Paint().apply { color = accentColor })
        return M
    }
    fun ensure(space: Float) {
        if (y + space > BOTTOM) {
            doc.finishPage(page)
            y = newPage() + 10f
        }
    }

    y = newPage() + 6f
    var textLeft = M
    if (logo != null) {
        val r = RectF(M, y, M + 52f, y + 52f)
        c.save()
        c.clipPath(Path().apply { addRoundRect(r, 12f, 12f, Path.Direction.CW) })
        c.drawBitmap(logo, null, r, Paint(Paint.FILTER_BITMAP_FLAG))
        c.restore()
        textLeft = M + 66f
    }
    c.drawText("Money to collect", textLeft, y + 22f, paint(20f, bold = true))
    c.drawText("${report.profile.name} · ${formatDate(report.issued)}", textLeft, y + 42f, paint(10f, MUTED))
    c.drawText("${report.currency} ${formatAmount(report.total)}", W - M, y + 22f, paint(18f, accentColor, true, Paint.Align.RIGHT))
    c.drawText("from ${report.people} ${if (report.people == 1) "person" else "people"}", W - M, y + 42f, paint(10f, MUTED, align = Paint.Align.RIGHT))
    y += 80f

    if (report.groups.isEmpty()) {
        c.drawText("Nobody owes you anything right now.", M, y, paint(12f, MUTED))
    }
    val rowText = paint(10.5f)
    report.groups.forEach { g ->
        ensure(70f)
        c.drawText(g.title.uppercase(), M, y, paint(9f, accentColor, bold = true))
        c.drawText("${report.currency} ${formatAmount(g.total)}", W - M, y, paint(9f, accentColor, true, Paint.Align.RIGHT))
        y += 8f
        c.drawLine(M, y, W - M, y, Paint().apply { color = accentColor; strokeWidth = 1.2f })
        g.lines.forEachIndexed { i, line ->
            ensure(30f)
            if (i % 2 == 1) c.drawRect(M, y, W - M, y + 30f, Paint().apply { color = ZEBRA })
            c.drawText(line.name, M + 10f, y + 19f, paint(11f, bold = true))
            c.drawText(line.detail, M + 210f, y + 19f, paint(9.5f, MUTED))
            c.drawText(formatAmount(line.amount), W - M - 10f, y + 19f, paint(11f, bold = true, align = Paint.Align.RIGHT))
            y += 30f
        }
        c.drawLine(M, y, W - M, y, Paint().apply { color = RULE; strokeWidth = 1f })
        y += 30f
    }
    if (report.groups.isNotEmpty()) {
        ensure(60f)
        val box = RectF(W - M - 230f, y - 10f, W - M, y + 44f)
        c.drawRoundRect(box, 10f, 10f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = accentColor })
        c.drawText("TOTAL TO COLLECT", box.left + 16f, box.top + 20f, paint(8.5f, 0xDDFFFFFF.toInt(), bold = true))
        c.drawText("${report.currency} ${formatAmount(report.total)}", box.left + 16f, box.top + 42f, paint(17f, 0xFFFFFFFF.toInt(), bold = true))
        y = box.bottom + 18f
        if (report.rates.isNotEmpty()) {
            c.drawText("Loans in other currencies converted at today's rates: ${report.rates.joinToString(", ")}", W - M, y, paint(8.5f, MUTED, align = Paint.Align.RIGHT))
        }
    }
    doc.finishPage(page)
    out.outputStream().use { doc.writeTo(it) }
    doc.close()
    logo?.recycle()
}

/**
 * Writes a finished collection's summary as an A4 PDF: what was collected and spent, how the
 * costs were split, each person's fair part and whether they get money back or still pay,
 * and every expense paid from it.
 */
fun writeSettlementPdf(
    plan: com.akkuma.trail.domain.SettlementPlan,
    profile: com.akkuma.trail.domain.Profile,
    names: Map<Long, String>,
    spending: List<Pair<com.akkuma.trail.domain.Entry, String>>,
    logoFile: File?,
    out: File,
) {
    val accentColor = accent(profile.color).light.toArgb()
    val cur = profile.homeCurrency
    val logo = loadLogo(logoFile)
    val doc = PdfDocument()
    var pageNo = 0
    lateinit var page: PdfDocument.Page
    lateinit var c: Canvas
    var y = 0f
    fun newPage(): Float {
        pageNo += 1
        page = doc.startPage(PdfDocument.PageInfo.Builder(W.toInt(), H.toInt(), pageNo).create())
        c = page.canvas
        c.drawRect(0f, 0f, W, 8f, Paint().apply { color = accentColor })
        return M
    }
    fun ensure(space: Float) {
        if (y + space > BOTTOM) { doc.finishPage(page); y = newPage() + 10f }
    }
    fun heading(text: String) {
        ensure(60f)
        c.drawText(text.uppercase(), M, y, paint(9f, accentColor, bold = true))
        y += 8f
        c.drawLine(M, y, W - M, y, Paint().apply { color = accentColor; strokeWidth = 1.2f })
    }

    y = newPage() + 6f
    var left = M
    if (logo != null) {
        val r = RectF(M, y, M + 52f, y + 52f)
        c.save(); c.clipPath(Path().apply { addRoundRect(r, 12f, 12f, Path.Direction.CW) })
        c.drawBitmap(logo, null, r, Paint(Paint.FILTER_BITMAP_FLAG)); c.restore()
        left = M + 66f
    }
    c.drawText(plan.summary.pool.name, left, y + 22f, paint(20f, bold = true))
    c.drawText("Final summary · ${profile.name} · ${formatDate(System.currentTimeMillis())}", left, y + 42f, paint(10f, MUTED))
    y += 76f

    // Three figures across the page.
    val figures = listOf(
        "COLLECTED" to formatAmount(plan.collected),
        "SPENT" to formatAmount(plan.spent),
        (if (plan.leftover >= 0) "LEFT OVER" else "SHORT BY") to formatAmount(abs(plan.leftover)),
    )
    val boxW = (W - 2 * M - 20f) / 3
    figures.forEachIndexed { i, (label, value) ->
        val x = M + i * (boxW + 10f)
        val r = RectF(x, y, x + boxW, y + 54f)
        c.drawRoundRect(r, 10f, 10f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = if (i == 2) accentColor else ZEBRA })
        c.drawText(label, r.left + 14f, r.top + 20f, paint(8.5f, if (i == 2) 0xDDFFFFFF.toInt() else MUTED, bold = true))
        c.drawText("$cur $value", r.left + 14f, r.top + 41f, paint(13.5f, if (i == 2) 0xFFFFFFFF.toInt() else INK, bold = true))
    }
    y += 84f

    heading("How it was split")
    y += 20f
    val who = plan.lines.size
    val how = plan.mode.explain + " Shared between $who ${if (who == 1) "person" else "people"}" +
        (if (plan.includeMe) ", including the organiser." else ", not counting the organiser.")
    wrap(how, paint(10f), W - 2 * M).forEach { c.drawText(it, M, y, paint(10f)); y += 14f }
    y += 18f

    heading("Each person")
    y += 4f
    val hp = paint(8.5f, MUTED, bold = true)
    val cPaid = W - M - 230f; val cFair = W - M - 130f; val cRes = W - M - 10f
    c.drawText("NAME", M + 10f, y + 16f, hp)
    c.drawText("PUT IN", cPaid, y + 16f, paint(8.5f, MUTED, true, Paint.Align.RIGHT))
    c.drawText("FAIR PART", cFair, y + 16f, paint(8.5f, MUTED, true, Paint.Align.RIGHT))
    c.drawText("RESULT", cRes, y + 16f, paint(8.5f, MUTED, true, Paint.Align.RIGHT))
    y += 24f
    plan.lines.forEachIndexed { i, l ->
        ensure(28f)
        if (i % 2 == 0) c.drawRect(M, y, W - M, y + 28f, Paint().apply { color = ZEBRA })
        val name = if (l.personId == null) "You (organiser)" else names[l.personId] ?: "Unknown"
        c.drawText(name, M + 10f, y + 18f, paint(10.5f, bold = true))
        c.drawText(formatAmount(l.paid), cPaid, y + 18f, paint(10f, align = Paint.Align.RIGHT))
        c.drawText(formatAmount(l.fair), cFair, y + 18f, paint(10f, align = Paint.Align.RIGHT))
        val (text, color) = when {
            l.personId == null -> "—" to MUTED
            l.net > 0 -> "Gets back ${formatAmount(l.net)}" to 0xFF0F7A4D.toInt()
            l.net < 0 -> "Pays ${formatAmount(-l.net)}" to 0xFFB3352B.toInt()
            else -> "Square" to MUTED
        }
        c.drawText(text, cRes, y + 18f, paint(10f, color, bold = true, align = Paint.Align.RIGHT))
        y += 28f
    }
    y += 26f

    if (spending.isNotEmpty()) {
        heading("What was spent")
        y += 6f
        spending.forEachIndexed { i, (e, label) ->
            ensure(24f)
            if (i % 2 == 1) c.drawRect(M, y, W - M, y + 24f, Paint().apply { color = ZEBRA })
            c.drawText(formatDate(e.date), M + 10f, y + 16f, paint(9.5f, MUTED))
            c.drawText(label, M + 100f, y + 16f, paint(10f))
            c.drawText(formatAmount(e.homeAmount), W - M - 10f, y + 16f, paint(10f, bold = true, align = Paint.Align.RIGHT))
            y += 24f
        }
        c.drawLine(M, y, W - M, y, Paint().apply { color = RULE; strokeWidth = 1f })
        y += 18f
        c.drawText("Total spent  $cur ${formatAmount(plan.spent)}", W - M - 10f, y, paint(10.5f, bold = true, align = Paint.Align.RIGHT))
    }
    doc.finishPage(page)
    out.outputStream().use { doc.writeTo(it) }
    doc.close()
    logo?.recycle()
}
