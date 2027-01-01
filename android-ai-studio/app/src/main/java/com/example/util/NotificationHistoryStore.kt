package com.example.util

import android.content.Context
import androidx.compose.runtime.Immutable
import com.example.data.model.NotificationItem
import org.json.JSONArray
import org.json.JSONObject

@Immutable
data class ClearedNotificationEntry(
    val notification: NotificationItem,
    val clearedAtMillis: Long
)

/**
 * Local per-employee archive for cleared notifications.
 * - Never deletes or modifies anything on the Hostinger/MySQL server.
 * - Omits inline Base64 image blobs to keep SharedPreferences lightweight.
 * - Wiped automatically on Sign Out or HTTP 401 to preserve shared-device privacy.
 */
class NotificationHistoryStore(context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun loadHistory(employeeId: String): List<ClearedNotificationEntry> {
        if (employeeId.isBlank()) return emptyList()
        val raw = prefs.getString(historyKey(employeeId), null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val obj = arr.optJSONObject(i) ?: continue
                    val id = obj.optString("id").trim()
                    if (id.isBlank()) continue
                    add(
                        ClearedNotificationEntry(
                            notification = NotificationItem(
                                id = id,
                                title = obj.optString("title"),
                                text = obj.optString("text"),
                                createdAt = obj.optString("createdAt"),
                                route = obj.optString("route"),
                                targetId = obj.optString("targetId"),
                                read = true,
                                image = "",
                                link = obj.optString("link"),
                                kind = obj.optString("kind")
                            ),
                            clearedAtMillis = obj.optLong("clearedAt", 0L)
                        )
                    )
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun addToHistory(employeeId: String, item: NotificationItem): List<ClearedNotificationEntry> {
        if (employeeId.isBlank()) return emptyList()
        val existing = loadHistory(employeeId).filterNot { it.notification.id == item.id }
        val updated = (listOf(ClearedNotificationEntry(item.copy(read = true, image = ""), System.currentTimeMillis())) + existing)
            .take(MAX_HISTORY_ITEMS)
        saveHistory(employeeId, updated)
        return updated
    }

    fun restoreFromHistory(employeeId: String, notificationId: String): List<ClearedNotificationEntry> {
        if (employeeId.isBlank()) return emptyList()
        val updated = loadHistory(employeeId).filterNot { it.notification.id == notificationId }
        saveHistory(employeeId, updated)
        return updated
    }

    fun clearHistory(employeeId: String): List<ClearedNotificationEntry> {
        if (employeeId.isBlank()) return emptyList()
        prefs.edit().remove(historyKey(employeeId)).apply()
        return emptyList()
    }

    fun wipeAll() {
        prefs.edit().clear().apply()
    }

    private fun saveHistory(employeeId: String, entries: List<ClearedNotificationEntry>) {
        val arr = JSONArray()
        entries.forEach { entry ->
            val n = entry.notification
            arr.put(
                JSONObject().apply {
                    put("id", n.id)
                    put("title", n.title.take(240))
                    put("text", n.text.take(1000))
                    put("createdAt", n.createdAt)
                    put("route", n.route)
                    put("targetId", n.targetId)
                    put("link", n.link)
                    put("kind", n.kind)
                    put("clearedAt", entry.clearedAtMillis)
                }
            )
        }
        prefs.edit().putString(historyKey(employeeId), arr.toString()).apply()
    }

    private fun historyKey(employeeId: String): String = "history_$employeeId"

    companion object {
        private const val PREFS_NAME = "shreyas_notification_history"
        private const val MAX_HISTORY_ITEMS = 50
    }
}
