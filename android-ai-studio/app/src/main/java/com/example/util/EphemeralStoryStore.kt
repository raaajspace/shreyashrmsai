package com.example.util

import android.content.Context
import android.net.Uri
import androidx.compose.runtime.Immutable
import com.example.data.model.PostMedia
import com.example.data.model.SquadPost
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

@Immutable
data class EphemeralStoryRecord(
    val id: String,
    val authorId: String,
    val authorName: String,
    val authorUsername: String,
    val authorPhoto: String,
    val caption: String,
    val localMediaPath: String,
    val mediaMime: String,
    val createdAtMillis: Long,
    val expiresAtMillis: Long,
    val likes: Int = 0,
    val liked: Boolean = false
) {
    fun toSquadPost(): SquadPost {
        val iso = EphemeralStoryStore.formatIso(createdAtMillis)
        val expIso = EphemeralStoryStore.formatIso(expiresAtMillis)
        val mediaFile = localMediaPath.takeIf { it.isNotBlank() }?.let { File(it) }?.takeIf { it.exists() }
        val mediaList = if (mediaFile != null) {
            listOf(
                PostMedia(
                    id = "local_media_$id",
                    mime = mediaMime.ifBlank { "image/jpeg" },
                    url = Uri.fromFile(mediaFile).toString()
                )
            )
        } else {
            emptyList()
        }
        return SquadPost(
            id = id,
            authorId = authorId,
            official = false,
            text = caption,
            media = mediaList,
            story = true,
            createdAt = iso,
            expires = expIso,
            likes = likes,
            liked = liked,
            authorName = authorName,
            authorUsername = authorUsername,
            authorPhoto = authorPhoto,
            isLocalEphemeral = true,
            expiresAtMillis = expiresAtMillis
        )
    }
}

/**
 * Ephemeral 12-hour local story storage.
 * - Never writes story content or media to the Hostinger/MySQL backend database.
 * - Stores optional media inside app cacheDir/ephemeral_stories/.
 * - Automatically purges metadata and media files once 12 hours elapse.
 * - Wiped immediately on sign-out or HTTP 401 for shared-device privacy.
 */
class EphemeralStoryStore(private val context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    private val mediaDir: File
        get() = File(context.cacheDir, MEDIA_DIR_NAME).apply { if (!exists()) mkdirs() }

    fun loadActiveStories(): List<EphemeralStoryRecord> {
        val now = System.currentTimeMillis()
        val all = readAllRaw()
        val active = mutableListOf<EphemeralStoryRecord>()
        val activePaths = mutableSetOf<String>()
        var changed = false

        all.forEach { story ->
            val fileOk = story.localMediaPath.isBlank() || File(story.localMediaPath).exists()
            if (story.expiresAtMillis > now && fileOk) {
                active.add(story)
                if (story.localMediaPath.isNotBlank()) activePaths.add(story.localMediaPath)
            } else {
                changed = true
                deleteLocalFile(story.localMediaPath)
            }
        }

        // Sweep orphaned media files from cacheDir/ephemeral_stories
        runCatching {
            mediaDir.listFiles()?.forEach { file ->
                if (file.absolutePath !in activePaths) {
                    file.delete()
                }
            }
        }

        val sorted = active.sortedByDescending { it.createdAtMillis }
        if (changed) {
            saveAllRaw(sorted)
        }
        return sorted
    }

    suspend fun addStory(
        authorId: String,
        authorName: String,
        authorUsername: String,
        authorPhoto: String,
        caption: String,
        mediaUri: Uri?
    ): Result<List<EphemeralStoryRecord>> = withContext(Dispatchers.IO) {
        try {
            val id = "local_story_${UUID.randomUUID().toString().replace("-", "").take(12)}"
            var savedPath = ""
            var savedMime = ""

            if (mediaUri != null) {
                val resolver = context.contentResolver
                val mime = resolver.getType(mediaUri).orEmpty().ifBlank { "image/jpeg" }
                if (!mime.startsWith("image/") && !mime.startsWith("video/")) {
                    return@withContext Result.failure(IllegalArgumentException("Only photos or videos can be shared as stories."))
                }
                val ext = when {
                    mime.contains("png") -> "png"
                    mime.contains("webp") -> "webp"
                    mime.contains("gif") -> "gif"
                    mime.contains("mp4") -> "mp4"
                    mime.contains("webm") -> "webm"
                    else -> "jpg"
                }
                val outFile = File(mediaDir, "$id.$ext")
                resolver.openInputStream(mediaUri)?.use { input ->
                    outFile.outputStream().use { output ->
                        val copied = input.copyTo(output)
                        if (copied > MAX_MEDIA_BYTES) {
                            outFile.delete()
                            return@withContext Result.failure(
                                IllegalArgumentException("Story media must be under 20 MB.")
                            )
                        }
                    }
                } ?: return@withContext Result.failure(IllegalArgumentException("Could not read selected media."))
                savedPath = outFile.absolutePath
                savedMime = mime
            }

            val now = System.currentTimeMillis()
            val entry = EphemeralStoryRecord(
                id = id,
                authorId = authorId,
                authorName = authorName.ifBlank { "Squad Member" },
                authorUsername = authorUsername.removePrefix("@"),
                authorPhoto = if (authorPhoto.startsWith("https://", ignoreCase = true)) authorPhoto else "",
                caption = caption.trim().take(500),
                localMediaPath = savedPath,
                mediaMime = savedMime,
                createdAtMillis = now,
                expiresAtMillis = now + TWELVE_HOURS_MS
            )

            val updated = (listOf(entry) + loadActiveStories()).take(MAX_STORIES)
            saveAllRaw(updated)
            Result.success(updated)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    fun toggleLike(storyId: String): List<EphemeralStoryRecord> {
        val current = loadActiveStories()
        val updated = current.map { s ->
            if (s.id == storyId) {
                val nowLiked = !s.liked
                val nextCount = (s.likes + if (nowLiked) 1 else -1).coerceAtLeast(0)
                s.copy(liked = nowLiked, likes = nextCount)
            } else s
        }
        saveAllRaw(updated)
        return updated
    }

    fun deleteStory(storyId: String): List<EphemeralStoryRecord> {
        val current = loadActiveStories()
        current.filter { it.id == storyId }.forEach { deleteLocalFile(it.localMediaPath) }
        val updated = current.filterNot { it.id == storyId }
        saveAllRaw(updated)
        return updated
    }

    fun wipeAll() {
        runCatching {
            mediaDir.listFiles()?.forEach { it.delete() }
        }
        prefs.edit().clear().apply()
    }

    fun isSafeLocalStoryUri(url: String?): Boolean {
        if (url.isNullOrBlank() || !url.startsWith("file://")) return false
        return try {
            val path = Uri.parse(url).path ?: return false
            val target = File(path).canonicalFile
            val root = mediaDir.canonicalFile
            target.path.startsWith(root.path) && target.exists()
        } catch (_: Exception) {
            false
        }
    }

    private fun deleteLocalFile(path: String) {
        if (path.isBlank()) return
        runCatching { File(path).delete() }
    }

    private fun readAllRaw(): List<EphemeralStoryRecord> {
        val raw = prefs.getString(KEY_STORIES, null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    val id = o.optString("id")
                    if (id.isBlank()) continue
                    add(
                        EphemeralStoryRecord(
                            id = id,
                            authorId = o.optString("authorId"),
                            authorName = o.optString("authorName"),
                            authorUsername = o.optString("authorUsername"),
                            authorPhoto = o.optString("authorPhoto"),
                            caption = o.optString("caption"),
                            localMediaPath = o.optString("localMediaPath"),
                            mediaMime = o.optString("mediaMime"),
                            createdAtMillis = o.optLong("createdAtMillis", 0L),
                            expiresAtMillis = o.optLong("expiresAtMillis", 0L),
                            likes = o.optInt("likes", 0),
                            liked = o.optBoolean("liked", false)
                        )
                    )
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun saveAllRaw(entries: List<EphemeralStoryRecord>) {
        val arr = JSONArray()
        entries.forEach { s ->
            arr.put(
                JSONObject().apply {
                    put("id", s.id)
                    put("authorId", s.authorId)
                    put("authorName", s.authorName)
                    put("authorUsername", s.authorUsername)
                    put("authorPhoto", s.authorPhoto)
                    put("caption", s.caption)
                    put("localMediaPath", s.localMediaPath)
                    put("mediaMime", s.mediaMime)
                    put("createdAtMillis", s.createdAtMillis)
                    put("expiresAtMillis", s.expiresAtMillis)
                    put("likes", s.likes)
                    put("liked", s.liked)
                }
            )
        }
        prefs.edit().putString(KEY_STORIES, arr.toString()).apply()
    }

    companion object {
        const val TWELVE_HOURS_MS = 12L * 60L * 60L * 1000L
        private const val MAX_STORIES = 40
        private const val MAX_MEDIA_BYTES = 20L * 1024L * 1024L
        private const val PREFS_NAME = "shreyas_ephemeral_stories_12h"
        private const val KEY_STORIES = "stories_json"
        private const val MEDIA_DIR_NAME = "ephemeral_stories"

        fun formatIso(millis: Long): String {
            return SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US).apply {
                timeZone = TimeZone.getTimeZone("UTC")
            }.format(Date(millis))
        }

        fun formatRemaining(expiresAtMillis: Long, nowMillis: Long = System.currentTimeMillis()): String {
            val left = (expiresAtMillis - nowMillis).coerceAtLeast(0L)
            if (left == 0L) return "Expired"
            val mins = left / 60_000L
            return when {
                mins >= 60L -> "${mins / 60L}h left"
                mins >= 1L -> "${mins}m left"
                else -> "<1m left"
            }
        }

        fun parseServerCreatedMillis(raw: String): Long? {
            val trimmed = raw.trim()
            if (trimmed.isBlank()) return null
            val patterns = listOf(
                "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
                "yyyy-MM-dd'T'HH:mm:ss'Z'",
                "yyyy-MM-dd HH:mm:ss",
                "yyyy-MM-dd"
            )
            patterns.forEach { pat ->
                runCatching {
                    val fmt = SimpleDateFormat(pat, Locale.US).apply {
                        if (pat.endsWith("'Z'")) timeZone = TimeZone.getTimeZone("UTC")
                    }
                    val parsed = fmt.parse(trimmed)
                    if (parsed != null) return parsed.time
                }
            }
            return null
        }
    }
}
