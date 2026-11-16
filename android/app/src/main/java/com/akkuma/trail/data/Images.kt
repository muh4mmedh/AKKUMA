package com.akkuma.trail.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import java.io.File
import java.util.UUID
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * The app's own copies of photos and profile images, in one private folder. The database only
 * stores file names, so the folder can be backed up and restored as a whole.
 */
class Images(context: Context) {
    private val app = context.applicationContext
    val dir: File = File(app.filesDir, "images").apply { mkdirs() }

    fun file(name: String): File = File(dir, name)

    /** A receipt or other photo: turned upright, at most 1600 px on the long side, JPEG. */
    suspend fun importPhoto(uri: Uri): String? = import(uri, 1600, Bitmap.CompressFormat.JPEG, "jpg", 82)

    /** A profile image: at most 512 px, PNG so transparent logos stay transparent. */
    suspend fun importLogo(uri: Uri): String? = import(uri, 512, Bitmap.CompressFormat.PNG, "png", 100)

    private suspend fun import(uri: Uri, maxPx: Int, format: Bitmap.CompressFormat, ext: String, quality: Int): String? =
        withContext(Dispatchers.IO) {
            runCatching {
                val resolver = app.contentResolver
                val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                resolver.openInputStream(uri)!!.use { BitmapFactory.decodeStream(it, null, bounds) }
                require(bounds.outWidth > 0 && bounds.outHeight > 0)
                var sample = 1
                while (maxOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= maxPx) sample *= 2
                val decoded = resolver.openInputStream(uri)!!.use {
                    BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample })
                }!!
                // Phones often save photos sideways and record the turn in the EXIF data.
                val degrees = runCatching {
                    val orientation = resolver.openInputStream(uri)!!.use {
                        ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
                    }
                    when (orientation) {
                        ExifInterface.ORIENTATION_ROTATE_90 -> 90
                        ExifInterface.ORIENTATION_ROTATE_180 -> 180
                        ExifInterface.ORIENTATION_ROTATE_270 -> 270
                        else -> 0
                    }
                }.getOrDefault(0)
                val scale = minOf(1f, maxPx.toFloat() / maxOf(decoded.width, decoded.height))
                val matrix = Matrix().apply { postScale(scale, scale); postRotate(degrees.toFloat()) }
                val upright = Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true)
                val name = "${UUID.randomUUID()}.$ext"
                file(name).outputStream().use { upright.compress(format, quality, it) }
                name
            }.getOrNull()
        }

    /** Removes files nothing points at any more (photos picked for an entry that was never saved). */
    suspend fun keepOnly(names: Set<String>) = withContext(Dispatchers.IO) {
        val hourAgo = System.currentTimeMillis() - 3600_000L
        dir.listFiles()?.filter { it.name !in names && it.lastModified() < hourAgo }?.forEach { it.delete() }
    }

    fun delete(name: String?) {
        if (name != null) file(name).delete()
    }
}
