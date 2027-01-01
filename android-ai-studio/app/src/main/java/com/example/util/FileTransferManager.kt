package com.example.util

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import android.print.PageRange
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import android.print.PrintManager
import android.provider.OpenableColumns
import android.webkit.MimeTypeMap
import androidx.core.content.FileProvider
import com.example.data.model.AdminAnnouncement
import com.example.data.model.EmployeeProfile
import com.example.data.model.EntityProjection
import com.example.data.model.PayslipItem
import com.example.data.model.ReimbursementBill
import com.example.data.remote.HrmsJsonParser
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class FileTransferManager(
    private val context: Context
) {
    private val downloadsDir: File
        get() = File(context.cacheDir, "downloads").apply { mkdirs() }

    private val cameraDir: File
        get() = File(context.cacheDir, "camera").apply { mkdirs() }

    fun createCameraCaptureUri(): Uri {
        val photoFile = File(cameraDir, "capture_${System.currentTimeMillis()}.jpg")
        return FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            photoFile
        )
    }

    /**
     * Decodes a validated base64 data URI (insurance e-card, employee document, or reimbursement bill)
     * into app-private cache confined strictly inside cacheDir/downloads and returns a FileProvider URI.
     */
    suspend fun saveDecodedDataUriToPrivateFile(
        dataUri: String,
        suggestedFileName: String,
        allowedMimes: Set<String>
    ): Result<DownloadedFile> = withContext(Dispatchers.IO) {
        try {
            val decoded = DataUriHelper.decodeSafeDataUri(dataUri, allowedMimes)
                ?: return@withContext Result.failure(
                    SecurityException("File format is not allowed or failed signature verification.")
                )
            val ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(decoded.mimeType)
                ?: suggestedFileName.substringAfterLast('.', "bin")
            val baseName = sanitizeFileName(suggestedFileName.substringBeforeLast('.'))
                .ifBlank { "shreyas_file_${System.currentTimeMillis()}" }
            val safeFileName = "$baseName.$ext"

            val baseCanonical = downloadsDir.canonicalPath + File.separator
            val outFile = File(downloadsDir, safeFileName).canonicalFile
            if (!outFile.path.startsWith(baseCanonical)) {
                return@withContext Result.failure(SecurityException("Invalid local file destination."))
            }

            FileOutputStream(outFile).use { it.write(decoded.bytes) }
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", outFile)
            Result.success(
                DownloadedFile(
                    uri = uri,
                    fileName = safeFileName,
                    mimeType = decoded.mimeType,
                    file = outFile
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun generateLocalPayslipPdf(
        employee: EmployeeProfile,
        payslip: PayslipItem,
        entity: EntityProjection?
    ): Result<DownloadedFile> {
        return PayslipPdfGenerator.generatePayslipPdf(context, employee, payslip, entity)
    }

    fun printPdfFile(activityContext: Context, downloaded: DownloadedFile): Boolean {
        val printManager = activityContext.getSystemService(Context.PRINT_SERVICE) as? PrintManager
            ?: return false
        val adapter = object : PrintDocumentAdapter() {
            override fun onLayout(
                oldAttributes: PrintAttributes?,
                newAttributes: PrintAttributes,
                cancellationSignal: CancellationSignal?,
                callback: LayoutResultCallback,
                extras: Bundle?
            ) {
                if (cancellationSignal?.isCanceled == true) {
                    callback.onLayoutCancelled()
                    return
                }
                val info = PrintDocumentInfo.Builder(downloaded.fileName)
                    .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                    .setPageCount(1)
                    .build()
                callback.onLayoutFinished(info, true)
            }

            override fun onWrite(
                pages: Array<out PageRange>?,
                destination: ParcelFileDescriptor,
                cancellationSignal: CancellationSignal?,
                callback: WriteResultCallback
            ) {
                try {
                    FileInputStream(downloaded.file).use { input ->
                        FileOutputStream(destination.fileDescriptor).use { output ->
                            input.copyTo(output)
                        }
                    }
                    callback.onWriteFinished(arrayOf(PageRange.ALL_PAGES))
                } catch (e: Exception) {
                    callback.onWriteFailed(e.message)
                }
            }
        }
        return try {
            printManager.print(downloaded.fileName, adapter, null)
            true
        } catch (_: Exception) {
            false
        }
    }

    fun openFile(downloaded: DownloadedFile): Boolean {
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(downloaded.uri, downloaded.mimeType)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return try {
            context.startActivity(Intent.createChooser(intent, "Open ${downloaded.fileName}").apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            })
            true
        } catch (_: ActivityNotFoundException) {
            false
        }
    }

    fun shareFile(downloaded: DownloadedFile): Boolean {
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = downloaded.mimeType
            putExtra(Intent.EXTRA_STREAM, downloaded.uri)
            putExtra(Intent.EXTRA_SUBJECT, downloaded.fileName)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        return try {
            context.startActivity(Intent.createChooser(intent, "Share ${downloaded.fileName}").apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            })
            true
        } catch (_: ActivityNotFoundException) {
            false
        }
    }

    fun openExternalHttpsLink(url: String): Boolean {
        val safeUrl = HrmsJsonParser.sanitizeHttpsUrl(url) ?: return false
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(safeUrl)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return try {
            context.startActivity(intent)
            true
        } catch (_: ActivityNotFoundException) {
            false
        }
    }

    /**
     * Normalizes WhatsApp numbers matching the web portal convention:
     * 10-digit Indian mobile numbers receive the 91 country prefix; never auto-sends.
     */
    fun openWhatsApp(rawWhatsApp: String): Boolean {
        val digits = rawWhatsApp.filter { it.isDigit() }
        if (digits.length < 10 || digits.length > 15) return false
        val normalized = if (digits.length == 10) "91$digits" else digits
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$normalized")).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return try {
            context.startActivity(intent)
            true
        } catch (_: ActivityNotFoundException) {
            false
        }
    }

    fun openEmail(emailAddress: String): Boolean {
        val trimmed = emailAddress.trim()
        if (trimmed.isBlank() || !trimmed.contains("@")) return false
        val intent = Intent(Intent.ACTION_SENDTO).apply {
            data = Uri.parse("mailto:${Uri.encode(trimmed)}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return try {
            context.startActivity(intent)
            true
        } catch (_: ActivityNotFoundException) {
            false
        }
    }

    /**
     * Encodes a SAF-selected reimbursement bill into the exact PR #17 bill JSON structure:
     * - Enforces exact MIME allowlist
     * - Compresses images off UI thread
     * - Validates <= 4,200,000 encoded data URI characters
     */
    suspend fun encodeReimbursementBill(uri: Uri): Result<ReimbursementBill> = withContext(Dispatchers.IO) {
        try {
            val resolver = context.contentResolver
            val rawMime = resolver.getType(uri)?.lowercase()?.trim().orEmpty()
            val fileName = queryDisplayName(uri).take(200)

            if (rawMime !in DataUriHelper.ALLOWED_REIMBURSEMENT_MIMES) {
                return@withContext Result.failure(
                    IllegalArgumentException("Unsupported receipt file type ($rawMime). Allowed: PDF, JPG, PNG, WebP, Office docs, TXT, CSV.")
                )
            }

            if (rawMime.startsWith("image/") && rawMime != "image/gif") {
                val compressed = DataUriHelper.encodeCompressedImageDataUri(
                    context = context,
                    uri = uri,
                    maxDimensionPx = 1800,
                    maxUriChars = 3_800_000
                )
                return@withContext compressed.map { dataUrl ->
                    val jpegName = fileName.substringBeforeLast('.') + ".jpg"
                    ReimbursementBill(
                        fileName = jpegName.take(200),
                        fileType = "image/jpeg",
                        dataUrl = dataUrl
                    )
                }
            }

            val bytes = resolver.openInputStream(uri)?.use { it.readBytes() }
                ?: return@withContext Result.failure(IllegalStateException("Unable to read selected file."))
            if (!DataUriHelper.matchesMagicBytes(rawMime, bytes)) {
                return@withContext Result.failure(IllegalArgumentException("Selected file content does not match $rawMime."))
            }
            val dataUrl = DataUriHelper.encodeBytesToDataUri(rawMime, bytes)
            if (dataUrl.length > 4_200_000) {
                return@withContext Result.failure(IllegalArgumentException("Attachment exceeds the 4.2M character limit. Please pick a smaller file."))
            }
            Result.success(
                ReimbursementBill(
                    fileName = fileName,
                    fileType = rawMime,
                    dataUrl = dataUrl
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    /**
     * Reads raw binary bytes for POST /api/employee/squad-media (exact allowed MIME, <= 15,000,000 bytes).
     */
    suspend fun readRawMediaForUpload(uri: Uri): Result<RawMediaPayload> = withContext(Dispatchers.IO) {
        try {
            val resolver = context.contentResolver
            val mime = resolver.getType(uri)?.lowercase()?.trim().orEmpty()
            if (mime !in DataUriHelper.ALLOWED_RAW_MEDIA_MIMES) {
                return@withContext Result.failure(
                    IllegalArgumentException("Unsupported media type ($mime). Allowed: JPEG, PNG, WebP, MP4, WebM.")
                )
            }
            val bytes = resolver.openInputStream(uri)?.use { it.readBytes() }
                ?: return@withContext Result.failure(IllegalStateException("Unable to read media file."))
            if (bytes.size > 15_000_000) {
                return@withContext Result.failure(IllegalArgumentException("Media exceeds the 15 MB upload limit."))
            }
            if (!DataUriHelper.matchesMagicBytes(mime, bytes)) {
                return@withContext Result.failure(IllegalArgumentException("Media signature does not match $mime."))
            }
            Result.success(RawMediaPayload(bytes = bytes, mimeType = mime))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    private fun queryDisplayName(uri: Uri): String {
        var displayName = "attachment_${System.currentTimeMillis()}"
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                if (idx >= 0) {
                    cursor.getString(idx)?.takeIf { it.isNotBlank() }?.let { displayName = sanitizeFileName(it) }
                }
            }
        }
        return displayName
    }

    fun clearAllCachedFiles() {
        downloadsDir.listFiles()?.forEach { it.delete() }
        cameraDir.listFiles()?.forEach { it.delete() }
    }

    private fun sanitizeFileName(raw: String): String {
        return raw.replace(Regex("[^a-zA-Z0-9._-]"), "_").take(120)
    }
}

/**
 * Per-employee local announcement popup dismissal tracker per PR #17 section 6.4:
 * - once: dismissed permanently until app data cleared
 * - daily: dismissed for current local calendar day (YYYY-MM-DD)
 * - launch: dismissed in memory for the current app launch only
 */
class AnnouncementDismissalStore(context: Context) {
    private val prefs = context.getSharedPreferences("shreyas_announcement_dismissals", Context.MODE_PRIVATE)
    private val launchDismissed = mutableSetOf<String>()

    fun shouldShowPopup(employeeId: String, announcement: AdminAnnouncement): Boolean {
        if (!announcement.enabled || !announcement.kind.equals("popup", ignoreCase = true)) return false
        val key = "${employeeId}_${announcement.id}"
        return when (announcement.frequency.lowercase()) {
            "launch" -> key !in launchDismissed
            "daily" -> prefs.getString("daily_$key", null) != todayKey()
            else -> !prefs.getBoolean("once_$key", false)
        }
    }

    fun markDismissed(employeeId: String, announcement: AdminAnnouncement) {
        val key = "${employeeId}_${announcement.id}"
        when (announcement.frequency.lowercase()) {
            "launch" -> launchDismissed.add(key)
            "daily" -> prefs.edit().putString("daily_$key", todayKey()).apply()
            else -> prefs.edit().putBoolean("once_$key", true).apply()
        }
    }

    fun clearLaunchState() {
        launchDismissed.clear()
    }

    private fun todayKey(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
}

data class DownloadedFile(
    val uri: Uri,
    val fileName: String,
    val mimeType: String,
    val file: File
)

data class RawMediaPayload(
    val bytes: ByteArray,
    val mimeType: String
)
