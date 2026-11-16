package com.akkuma.trail.ui

import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.LruCache
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.FileProvider
import com.akkuma.trail.data.Images
import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** The app's image folder, for composables that show a saved picture without a view model. */
val LocalImages = staticCompositionLocalOf<Images?> { null }

private val bitmaps = object : LruCache<String, Bitmap>(24 * 1024 * 1024) {
    override fun sizeOf(key: String, value: Bitmap) = value.byteCount
}

private suspend fun decodeImage(file: File?, key: String?, maxPx: Int): ImageBitmap? {
    if (file == null || key == null) return null
    return withContext(Dispatchers.IO) {
        runCatching {
            val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeFile(file.path, bounds)
            var sample = 1
            while (maxOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= maxPx) sample *= 2
            BitmapFactory.decodeFile(file.path, BitmapFactory.Options().apply { inSampleSize = sample })
                ?.also { bitmaps.put(key, it) }?.asImageBitmap()
        }.getOrNull()
    }
}

/** Decodes [file] at roughly [maxPx] on its long side, off the main thread, remembering recent ones. */
// The check does not see the assignment below (it does assign `value`).
@Suppress("ProduceStateDoesNotAssignValue")
@Composable
fun rememberImage(file: File?, maxPx: Int): ImageBitmap? {
    val key = file?.let { "${it.path}@$maxPx" }
    val image by produceState(key?.let { bitmaps.get(it)?.asImageBitmap() }, key) {
        value = value ?: decodeImage(file, key, maxPx)
    }
    return image
}

@Composable
fun LocalImage(file: File?, modifier: Modifier = Modifier, maxPx: Int = 400, contentScale: ContentScale = ContentScale.Crop) {
    val image = rememberImage(file, maxPx)
    if (image != null) {
        Image(image, contentDescription = null, contentScale = contentScale, modifier = modifier)
    } else {
        Box(modifier.background(MaterialTheme.colorScheme.surfaceVariant))
    }
}

/** A content:// link other apps can open for a file in the shared cache or the image folder. */
fun shareUri(context: Context, file: File): Uri = FileProvider.getUriForFile(context, "${context.packageName}.files", file)

fun shareFile(context: Context, file: File, mime: String, text: String? = null, title: String = "Share") {
    val uri = shareUri(context, file)
    val send = Intent(Intent.ACTION_SEND).apply {
        type = mime
        putExtra(Intent.EXTRA_STREAM, uri)
        if (text != null) putExtra(Intent.EXTRA_TEXT, text)
        clipData = ClipData.newRawUri(file.name, uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    context.startActivity(Intent.createChooser(send, title))
}

fun shareText(context: Context, text: String, title: String = "Send") {
    val send = Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_TEXT, text) }
    context.startActivity(Intent.createChooser(send, title))
}

/** A folder in the cache for files handed to other apps; old ones are cleared each time. */
fun sharedDir(context: Context): File = File(context.cacheDir, "shared").apply { mkdirs() }

/**
 * Launchers for adding a photo from the camera or the gallery. Each picked photo is copied into
 * the app (upright and resized) and its file name passed to [onAdded].
 */
class PhotoPicker(val camera: () -> Unit, val gallery: () -> Unit, val busy: Boolean)

@Composable
fun rememberPhotoPicker(vm: MainViewModel, logo: Boolean = false, onAdded: (String) -> Unit): PhotoPicker {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var shot by remember { mutableStateOf<File?>(null) }

    fun import(uri: Uri) {
        busy = true
        scope.launch {
            val name = if (logo) vm.images.importLogo(uri) else vm.images.importPhoto(uri)
            busy = false
            if (name != null) onAdded(name) else vm.message.value = "Could not read that picture"
        }
    }

    val gallery = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri -> if (uri != null) import(uri) }
    val camera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        val file = shot
        if (ok && file != null && file.length() > 0) import(Uri.fromFile(file))
    }
    return PhotoPicker(
        camera = {
            val file = File(sharedDir(context), "camera-${System.currentTimeMillis()}.jpg")
            shot = file
            runCatching { camera.launch(shareUri(context, file)) }
                .onFailure { vm.message.value = "No camera app found" }
        },
        gallery = { gallery.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
        busy = busy,
    )
}

/** A photo strip: thumbnails (tap to view, optional remove) and, when [picker] is given, add buttons. */
@Composable
fun PhotoStrip(
    files: List<File>,
    onOpen: (File) -> Unit,
    onRemove: ((Int) -> Unit)? = null,
    picker: PhotoPicker? = null,
) {
    Row(
        Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        files.forEachIndexed { i, file ->
            Box(Modifier.size(88.dp)) {
                LocalImage(file, Modifier.fillMaxSize().clip(RoundedCornerShape(14.dp)).clickable { onOpen(file) })
                if (onRemove != null) {
                    Box(
                        Modifier.align(Alignment.TopEnd).padding(4.dp).size(26.dp)
                            .background(Color.Black.copy(alpha = 0.6f), CircleShape).clickable { onRemove(i) },
                        contentAlignment = Alignment.Center,
                    ) { Icon(Icons.Filled.Close, "Remove photo", tint = Color.White, modifier = Modifier.size(16.dp)) }
                }
            }
        }
        if (picker != null) {
            AddTile(Icons.Filled.PhotoCamera, "Camera", picker.busy, picker.camera)
            AddTile(Icons.Filled.PhotoLibrary, "Gallery", picker.busy, picker.gallery)
        }
    }
}

@Composable
private fun AddTile(icon: ImageVector, label: String, busy: Boolean, onClick: () -> Unit) {
    Column(
        Modifier.size(88.dp).glass(RoundedCornerShape(14.dp)).clickable(enabled = !busy, onClick = onClick),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        if (busy) {
            CircularProgressIndicator(Modifier.size(22.dp), strokeWidth = 2.dp)
        } else {
            Icon(icon, null, tint = MaterialTheme.colorScheme.primary)
            Spacer(Modifier.height(6.dp))
            Text(label, style = MaterialTheme.typography.labelMedium)
        }
    }
}

/** A photo filling the screen, with close and share. */
@Composable
fun PhotoViewer(file: File, onDismiss: () -> Unit) {
    val context = LocalContext.current
    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(Modifier.fillMaxSize().background(Color.Black)) {
            LocalImage(file, Modifier.fillMaxSize(), maxPx = 2000, contentScale = ContentScale.Fit)
            Row(Modifier.fillMaxWidth().statusBarsPadding().padding(8.dp)) {
                IconButton(onClick = onDismiss) { Icon(Icons.Filled.Close, "Close", tint = Color.White) }
                Spacer(Modifier.weight(1f))
                IconButton(onClick = { shareFile(context, file, "image/jpeg", title = "Share photo") }) {
                    Icon(Icons.Filled.Share, "Share photo", tint = Color.White)
                }
            }
        }
    }
}
