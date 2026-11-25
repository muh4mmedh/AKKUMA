package com.akkuma.chat.data

import android.app.ActivityManager
import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.os.StatFs
import android.provider.OpenableColumns
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

/** A downloadable build of the bundled model. */
data class ModelVariant(
    val id: String,
    val label: String,
    val fileName: String,
    val sizeBytes: Long,
    val description: String,
) {
    val url: String get() = "$REPO_URL/resolve/main/$fileName?download=true"

    /** Rough RAM needed: weights plus KV cache and runtime overhead. */
    val recommendedRamBytes: Long get() = sizeBytes + 2L * 1024 * 1024 * 1024

    companion object {
        const val REPO = "AtomicChat/Inkling-2-Mini-Uncensored-GGUF"
        const val REPO_URL = "https://huggingface.co/$REPO"
    }
}

object ModelCatalog {
    const val MODEL_NAME = "Inkling 2 Mini Uncensored"

    val variants = listOf(
        ModelVariant(
            id = "IQ2_M",
            label = "IQ2_M · Compact",
            fileName = "Inkling-2-Mini-Uncensored-AD-IQ2_M.gguf",
            sizeBytes = 8_665_091_680L,
            description = "Smallest build. Best choice for phones with 12 GB RAM.",
        ),
        ModelVariant(
            id = "IQ3_S",
            label = "IQ3_S · Balanced",
            fileName = "Inkling-2-Mini-Uncensored-AD-IQ3_S.gguf",
            sizeBytes = 13_340_510_176L,
            description = "Better quality. Needs a phone with 16 GB RAM or more.",
        ),
        ModelVariant(
            id = "Q4_K",
            label = "Q4_K · Quality",
            fileName = "Inkling-2-Mini-Uncensored-AD-Q4_K.gguf",
            sizeBytes = 16_525_559_776L,
            description = "Highest quality. Needs 18 GB+ RAM; mostly for tablets and high-end devices.",
        ),
    )
}

sealed class DownloadStatus {
    data object Idle : DownloadStatus()
    data class Running(val variant: ModelVariant?, val downloaded: Long, val total: Long, val paused: Boolean, val reason: String?) : DownloadStatus()
    data class Done(val file: File) : DownloadStatus()
    data class Failed(val reason: String) : DownloadStatus()
}

class ModelManager(private val context: Context, private val settings: SettingsStore) {

    private val dm = context.getSystemService(DownloadManager::class.java)
    private var openFd: ParcelFileDescriptor? = null

    val modelsDir: File get() = File(context.getExternalFilesDir(null), "models").apply { mkdirs() }

    fun totalRamBytes(): Long {
        val mi = ActivityManager.MemoryInfo()
        context.getSystemService(ActivityManager::class.java).getMemoryInfo(mi)
        return mi.totalMem
    }

    fun freeStorageBytes(): Long = StatFs(modelsDir.absolutePath).availableBytes

    fun localFile(variant: ModelVariant) = File(modelsDir, variant.fileName)

    fun downloadedVariants(): List<ModelVariant> =
        ModelCatalog.variants.filter { localFile(it).let { f -> f.exists() && f.length() == it.sizeBytes } }

    fun startDownload(variant: ModelVariant) {
        cancelDownload()
        val target = localFile(variant)
        if (target.exists()) target.delete()
        val req = DownloadManager.Request(Uri.parse(variant.url))
            .setTitle("${ModelCatalog.MODEL_NAME} (${variant.id})")
            .setDescription("Downloading model for Akkuma")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setDestinationUri(Uri.fromFile(target))
            .setAllowedOverMetered(true)
            .setAllowedOverRoaming(false)
        settings.downloadId = dm.enqueue(req)
        settings.downloadFile = variant.fileName
    }

    fun cancelDownload() {
        val id = settings.downloadId
        if (id >= 0) dm.remove(id)
        settings.downloadId = -1
        settings.downloadFile = ""
    }

    fun queryDownload(): DownloadStatus {
        val id = settings.downloadId
        if (id < 0) return DownloadStatus.Idle
        val variant = ModelCatalog.variants.firstOrNull { it.fileName == settings.downloadFile }
        dm.query(DownloadManager.Query().setFilterById(id)).use { c ->
            if (!c.moveToFirst()) {
                settings.downloadId = -1
                return DownloadStatus.Idle
            }
            val status = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))
            val done = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))
            val total = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES))
                .takeIf { it > 0 } ?: variant?.sizeBytes ?: -1L
            val reason = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON))
            return when (status) {
                DownloadManager.STATUS_SUCCESSFUL -> {
                    settings.downloadId = -1
                    val f = variant?.let { localFile(it) }
                    if (f != null && f.exists() && f.length() == variant.sizeBytes) DownloadStatus.Done(f)
                    else DownloadStatus.Failed("The downloaded file is incomplete. Please try again.")
                }
                DownloadManager.STATUS_FAILED -> {
                    settings.downloadId = -1
                    DownloadStatus.Failed(failureText(reason))
                }
                DownloadManager.STATUS_PAUSED -> DownloadStatus.Running(variant, done, total, true, pauseText(reason))
                else -> DownloadStatus.Running(variant, done, total, false, null)
            }
        }
    }

    private fun pauseText(reason: Int) = when (reason) {
        DownloadManager.PAUSED_WAITING_FOR_NETWORK -> "Waiting for network"
        DownloadManager.PAUSED_QUEUED_FOR_WIFI -> "Waiting for Wi-Fi"
        DownloadManager.PAUSED_WAITING_TO_RETRY -> "Connection lost, retrying"
        else -> "Paused"
    }

    private fun failureText(reason: Int) = when (reason) {
        DownloadManager.ERROR_INSUFFICIENT_SPACE -> "Not enough free storage for the model."
        DownloadManager.ERROR_DEVICE_NOT_FOUND -> "Storage isn't available."
        DownloadManager.ERROR_HTTP_DATA_ERROR, DownloadManager.ERROR_TOO_MANY_REDIRECTS,
        DownloadManager.ERROR_UNHANDLED_HTTP_CODE -> "The server connection failed. Please try again."
        else -> "Download failed (code $reason)."
    }

    fun deleteVariant(variant: ModelVariant) {
        localFile(variant).delete()
    }

    /** Remembers a GGUF file picked with the system file picker (no copy is made). */
    fun rememberPickedFile(uri: Uri): String {
        context.contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
        return displayName(uri)
    }

    fun displayName(uri: Uri): String =
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
            if (c.moveToFirst()) c.getString(0) else null
        } ?: uri.lastPathSegment ?: "model.gguf"

    /**
     * Turns the saved model location into a path llama.cpp can open.
     * content:// URIs are opened and exposed as /proc/self/fd/N (kept open while loaded).
     */
    suspend fun resolvePath(location: String): String = withContext(Dispatchers.IO) {
        openFd?.close()
        openFd = null
        if (location.startsWith("content://")) {
            val pfd = context.contentResolver.openFileDescriptor(Uri.parse(location), "r")
                ?: throw IllegalStateException("Can't open the selected model file.")
            openFd = pfd
            "/proc/self/fd/${pfd.fd}"
        } else {
            val f = File(location)
            if (!f.exists()) throw IllegalStateException("The model file is missing. Download it again from Settings.")
            f.absolutePath
        }
    }

    fun releaseFd() {
        openFd?.close()
        openFd = null
    }
}

fun formatBytes(bytes: Long): String {
    if (bytes < 0) return "?"
    val gb = bytes / (1024.0 * 1024 * 1024)
    if (gb >= 1) return "%.1f GB".format(gb)
    val mb = bytes / (1024.0 * 1024)
    return "%.0f MB".format(mb)
}
