package com.example.util

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import kotlin.math.max

/**
 * Safe local Data URI encoder/decoder and image compressor matching the PR #17 HRMS API constraints:
 * - Safe image allowlist: image/jpeg, image/png, image/webp, image/gif
 * - Safe document/bill allowlist: PDF, Office docs, plain text, CSV, images
 * - Magic-byte verification on decoded bytes
 * - Compression for profile avatar (<= 1,400,000 URI chars for directory safePhoto compatibility)
 */
object DataUriHelper {

    val ALLOWED_IMAGE_MIMES = setOf("image/jpeg", "image/png", "image/webp", "image/gif")
    val ALLOWED_DOC_DOWNLOAD_MIMES = setOf("application/pdf", "image/jpeg", "image/png", "image/webp")
    val ALLOWED_INSURANCE_MIMES = setOf("application/pdf", "image/jpeg", "image/png", "image/webp", "image/gif")
    val ALLOWED_REIMBURSEMENT_MIMES = setOf(
        "image/jpeg", "image/png", "image/webp", "image/gif",
        "application/pdf",
        "application/msword",
        "application/vnd.ms-excel",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "text/plain",
        "text/csv"
    )
    val ALLOWED_RAW_MEDIA_MIMES = setOf(
        "image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"
    )

    data class DecodedDataUri(
        val mimeType: String,
        val bytes: ByteArray
    )

    /**
     * Converts a data:image/... URI into decoded bytes for Coil AsyncImage, or passes
     * validated https:// URLs through directly. Returns null for unsafe or invalid inputs.
     */
    fun toCoilImageModel(raw: String?): Any? {
        if (raw.isNullOrBlank()) return null
        val trimmed = raw.trim()
        if (trimmed.startsWith("https://", ignoreCase = true)) {
            return trimmed
        }
        if (trimmed.startsWith("data:", ignoreCase = true)) {
            val decoded = decodeSafeDataUri(trimmed, ALLOWED_IMAGE_MIMES) ?: return null
            return decoded.bytes
        }
        return null
    }

    /**
     * Resolves an image model for 12-hour stories: accepts https://, safe data:image/...,
     * or a file:// URI strictly inside cacheDir/ephemeral_stories/.
     */
    fun toStoryCoilImageModel(context: Context, raw: String?): Any? {
        if (raw.isNullOrBlank()) return null
        val trimmed = raw.trim()
        if (trimmed.startsWith("file://", ignoreCase = true)) {
            return try {
                val path = Uri.parse(trimmed).path ?: return null
                val target = java.io.File(path).canonicalFile
                val root = java.io.File(context.cacheDir, "ephemeral_stories").canonicalFile
                if (target.path.startsWith(root.path) && target.exists()) target else null
            } catch (_: Exception) {
                null
            }
        }
        return toCoilImageModel(trimmed)
    }

    fun decodeSafeDataUri(
        dataUri: String?,
        allowedMimes: Set<String>
    ): DecodedDataUri? {
        if (dataUri.isNullOrBlank()) return null
        val trimmed = dataUri.trim()
        if (!trimmed.startsWith("data:", ignoreCase = true)) return null
        val commaIndex = trimmed.indexOf(',')
        if (commaIndex <= 5) return null
        val header = trimmed.substring(5, commaIndex).lowercase()
        if (!header.endsWith(";base64")) return null
        val mime = header.removeSuffix(";base64").trim()
        if (mime !in allowedMimes) return null
        val base64Part = trimmed.substring(commaIndex + 1)
        return try {
            val bytes = Base64.decode(base64Part, Base64.DEFAULT)
            if (bytes.isEmpty() || !matchesMagicBytes(mime, bytes)) return null
            DecodedDataUri(mimeType = mime, bytes = bytes)
        } catch (_: Exception) {
            null
        }
    }

    fun matchesMagicBytes(mimeType: String, bytes: ByteArray): Boolean {
        if (bytes.size < 4) return mimeType == "text/plain" || mimeType == "text/csv"
        return when (mimeType) {
            "application/pdf" -> bytes[0] == 0x25.toByte() && bytes[1] == 0x50.toByte() &&
                bytes[2] == 0x44.toByte() && bytes[3] == 0x46.toByte() // %PDF
            "image/jpeg" -> (bytes[0].toInt() and 0xFF) == 0xFF && (bytes[1].toInt() and 0xFF) == 0xD8
            "image/png" -> (bytes[0].toInt() and 0xFF) == 0x89 && bytes[1] == 0x50.toByte() &&
                bytes[2] == 0x4E.toByte() && bytes[3] == 0x47.toByte()
            "image/gif" -> bytes[0] == 0x47.toByte() && bytes[1] == 0x49.toByte() && bytes[2] == 0x46.toByte()
            "image/webp" -> bytes.size >= 12 &&
                bytes[0] == 0x52.toByte() && bytes[1] == 0x49.toByte() &&
                bytes[8] == 0x57.toByte() && bytes[9] == 0x45.toByte()
            "video/mp4" -> bytes.size >= 8 &&
                bytes[4] == 0x66.toByte() && bytes[5] == 0x74.toByte() &&
                bytes[6] == 0x79.toByte() && bytes[7] == 0x70.toByte()
            "video/webm" -> (bytes[0].toInt() and 0xFF) == 0x1A && (bytes[1].toInt() and 0xFF) == 0x45
            else -> true
        }
    }

    /**
     * Compresses an Android image URI off the UI thread into a JPEG Base64 data URI
     * safely below [maxUriChars] (default 1,350,000 chars for directory safePhoto & cover compatibility).
     */
    suspend fun encodeCompressedImageDataUri(
        context: Context,
        uri: Uri,
        maxDimensionPx: Int = 1280,
        maxUriChars: Int = 1_350_000
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val resolver = context.contentResolver
            val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, boundsOpts) }
            if (boundsOpts.outWidth <= 0 || boundsOpts.outHeight <= 0) {
                return@withContext Result.failure(IllegalArgumentException("Unable to read selected image."))
            }

            val maxSide = max(boundsOpts.outWidth, boundsOpts.outHeight)
            var sampleSize = 1
            while (maxSide / sampleSize > maxDimensionPx * 2) {
                sampleSize *= 2
            }

            val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sampleSize }
            val decoded = resolver.openInputStream(uri)?.use {
                BitmapFactory.decodeStream(it, null, decodeOpts)
            } ?: return@withContext Result.failure(IllegalArgumentException("Image could not be decoded."))

            val scaled = scaleBitmapIfNeeded(decoded, maxDimensionPx)
            if (scaled !== decoded) decoded.recycle()

            var quality = 86
            var resultUri: String? = null
            while (quality >= 40) {
                val out = ByteArrayOutputStream()
                scaled.compress(Bitmap.CompressFormat.JPEG, quality, out)
                val b64 = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
                val candidate = "data:image/jpeg;base64,$b64"
                if (candidate.length <= maxUriChars) {
                    resultUri = candidate
                    break
                }
                quality -= 12
            }
            scaled.recycle()

            if (resultUri == null) {
                Result.failure(IllegalArgumentException("Image is too large even after compression. Please pick a smaller image."))
            } else {
                Result.success(resultUri)
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    fun encodeBytesToDataUri(mimeType: String, bytes: ByteArray): String {
        val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
        return "data:$mimeType;base64,$b64"
    }

    private fun scaleBitmapIfNeeded(bitmap: Bitmap, maxDimension: Int): Bitmap {
        val maxSide = max(bitmap.width, bitmap.height)
        if (maxSide <= maxDimension) return bitmap
        val ratio = maxDimension.toFloat() / maxSide.toFloat()
        val targetW = (bitmap.width * ratio).toInt().coerceAtLeast(1)
        val targetH = (bitmap.height * ratio).toInt().coerceAtLeast(1)
        return Bitmap.createScaledBitmap(bitmap, targetW, targetH, true)
    }
}
