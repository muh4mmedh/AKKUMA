package com.akkuma.chat.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** Block-level pieces of a Markdown document. */
private sealed class MdBlock {
    data class Heading(val level: Int, val text: String) : MdBlock()
    data class Paragraph(val text: String) : MdBlock()
    data class Code(val lang: String, val code: String) : MdBlock()
    data class ListItem(val marker: String, val text: String, val indent: Int) : MdBlock()
    data class Quote(val text: String) : MdBlock()
    data object Rule : MdBlock()
}

private val orderedRe = Regex("""^(\s*)(\d+)[.)]\s+(.*)$""")
private val bulletRe = Regex("""^(\s*)[-*+]\s+(.*)$""")
private val headingRe = Regex("""^(#{1,6})\s+(.*)$""")

private fun parseBlocks(src: String): List<MdBlock> {
    val out = mutableListOf<MdBlock>()
    val lines = src.replace("\r\n", "\n").split('\n')
    val para = StringBuilder()
    fun flush() {
        if (para.isNotBlank()) out += MdBlock.Paragraph(para.toString().trim())
        para.clear()
    }
    var i = 0
    while (i < lines.size) {
        val line = lines[i]
        val trimmed = line.trimStart()
        when {
            trimmed.startsWith("```") -> {
                flush()
                val lang = trimmed.removePrefix("```").trim()
                val code = StringBuilder()
                i++
                while (i < lines.size && !lines[i].trimStart().startsWith("```")) {
                    code.appendLine(lines[i]); i++
                }
                out += MdBlock.Code(lang, code.toString().trimEnd('\n'))
            }
            trimmed.isEmpty() -> flush()
            headingRe.matches(trimmed) -> {
                flush()
                val m = headingRe.find(trimmed)!!
                out += MdBlock.Heading(m.groupValues[1].length, m.groupValues[2])
            }
            trimmed.matches(Regex("""^([-*_])(\s*\1){2,}\s*$""")) -> { flush(); out += MdBlock.Rule }
            bulletRe.matches(line) -> {
                flush()
                val m = bulletRe.find(line)!!
                out += MdBlock.ListItem("•", m.groupValues[2], m.groupValues[1].length / 2)
            }
            orderedRe.matches(line) -> {
                flush()
                val m = orderedRe.find(line)!!
                out += MdBlock.ListItem("${m.groupValues[2]}.", m.groupValues[3], m.groupValues[1].length / 2)
            }
            trimmed.startsWith(">") -> {
                flush()
                out += MdBlock.Quote(trimmed.removePrefix(">").trim())
            }
            else -> {
                if (para.isNotEmpty()) para.append('\n')
                para.append(line)
            }
        }
        i++
    }
    flush()
    return out
}

/** Inline Markdown: **bold**, *italic*, `code`, ~~strike~~, [link](url). */
fun inlineMarkdown(text: String, codeBg: Color, linkColor: Color): AnnotatedString = buildAnnotatedString {
    var i = 0
    while (i < text.length) {
        val rest = text.substring(i)
        when {
            rest.startsWith("**") || rest.startsWith("__") -> {
                val d = rest.substring(0, 2)
                val end = text.indexOf(d, i + 2)
                if (end > i + 2) {
                    withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(inlineMarkdown(text.substring(i + 2, end), codeBg, linkColor)) }
                    i = end + 2; continue
                }
            }
            rest.startsWith("~~") -> {
                val end = text.indexOf("~~", i + 2)
                if (end > i + 2) {
                    withStyle(SpanStyle(textDecoration = TextDecoration.LineThrough)) { append(text.substring(i + 2, end)) }
                    i = end + 2; continue
                }
            }
            rest.startsWith("`") -> {
                val end = text.indexOf('`', i + 1)
                if (end > i) {
                    withStyle(SpanStyle(fontFamily = FontFamily.Monospace, background = codeBg, fontSize = 14.sp)) {
                        append(" ${text.substring(i + 1, end)} ")
                    }
                    i = end + 1; continue
                }
            }
            (rest.startsWith("*") || rest.startsWith("_")) && rest.length > 1 && !rest[1].isWhitespace() -> {
                val d = rest[0]
                val end = text.indexOf(d, i + 1)
                if (end > i + 1 && !text[end - 1].isWhitespace()) {
                    withStyle(SpanStyle(fontStyle = FontStyle.Italic)) { append(text.substring(i + 1, end)) }
                    i = end + 1; continue
                }
            }
            rest.startsWith("[") -> {
                val close = text.indexOf("](", i)
                val endParen = if (close > 0) text.indexOf(')', close) else -1
                if (close > i && endParen > close) {
                    withStyle(SpanStyle(color = linkColor, textDecoration = TextDecoration.Underline)) {
                        append(text.substring(i + 1, close))
                    }
                    i = endParen + 1; continue
                }
            }
        }
        append(text[i])
        i++
    }
}

@Composable
fun MarkdownText(markdown: String, modifier: Modifier = Modifier, color: Color = MaterialTheme.colorScheme.onSurface) {
    val blocks = remember(markdown) { parseBlocks(markdown) }
    val codeBg = MaterialTheme.colorScheme.surfaceContainerHigh
    val link = MaterialTheme.colorScheme.primary
    val body = MaterialTheme.typography.bodyLarge.copy(color = color)

    SelectionContainer(modifier) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            for (b in blocks) {
                when (b) {
                    is MdBlock.Heading -> Text(
                        inlineMarkdown(b.text, codeBg, link),
                        style = when (b.level) {
                            1 -> MaterialTheme.typography.headlineSmall
                            2 -> MaterialTheme.typography.titleLarge
                            else -> MaterialTheme.typography.titleMedium
                        }.copy(fontWeight = FontWeight.SemiBold, color = color),
                        modifier = Modifier.padding(top = 4.dp),
                    )
                    is MdBlock.Paragraph -> Text(inlineMarkdown(b.text, codeBg, link), style = body)
                    is MdBlock.ListItem -> Row(Modifier.padding(start = (b.indent * 16).dp)) {
                        Text(b.marker, style = body, modifier = Modifier.width(if (b.marker == "•") 18.dp else 26.dp))
                        Text(inlineMarkdown(b.text, codeBg, link), style = body)
                    }
                    is MdBlock.Quote -> Row {
                        Box(
                            Modifier
                                .width(3.dp)
                                .size(width = 3.dp, height = 22.dp)
                                .background(MaterialTheme.colorScheme.primary.copy(alpha = 0.6f))
                        )
                        Text(
                            inlineMarkdown(b.text, codeBg, link),
                            style = body.copy(fontStyle = FontStyle.Italic, color = color.copy(alpha = 0.8f)),
                            modifier = Modifier.padding(start = 10.dp),
                        )
                    }
                    is MdBlock.Code -> CodeBlock(b.lang, b.code)
                    MdBlock.Rule -> HorizontalDivider(Modifier.padding(vertical = 4.dp))
                }
            }
        }
    }
}

@Composable
private fun CodeBlock(lang: String, code: String) {
    val clipboard = LocalClipboardManager.current
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(MaterialTheme.colorScheme.surfaceContainerHigh)
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .background(MaterialTheme.colorScheme.surfaceContainerHighest)
                .padding(start = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                lang.ifBlank { "code" },
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.weight(1f),
            )
            IconButton(onClick = { clipboard.setText(AnnotatedString(code)) }, modifier = Modifier.size(36.dp)) {
                Icon(Icons.Outlined.ContentCopy, contentDescription = "Copy code", modifier = Modifier.size(18.dp))
            }
        }
        Text(
            code,
            fontFamily = FontFamily.Monospace,
            fontSize = 13.sp,
            lineHeight = 19.sp,
            color = MaterialTheme.colorScheme.onSurface,
            modifier = Modifier
                .horizontalScroll(rememberScrollState())
                .padding(12.dp),
        )
    }
}
