package com.example.data.security

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.nio.ByteBuffer
import java.security.KeyStore
import java.util.concurrent.ConcurrentHashMap
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Persistent OkHttp CookieJar backed by Android Keystore AES-256-GCM encryption.
 *
 * Security invariants:
 * - Only persists and replays cookies for the configured trusted HTTPS host (hrms.shreyasops.com).
 * - Encryption key resides exclusively in AndroidKeyStore and never leaves secure storage.
 * - Ciphertext is stored in app-private noBackupFilesDir so session tokens are never cloud-backed.
 * - Passwords are never persisted; [clearAll] wipes both memory and encrypted disk state.
 */
class KeystoreCookieJar(
    context: Context,
    private val trustedHost: String = "hrms.shreyasops.com",
    private val storageFile: File = File(context.noBackupFilesDir, "shreyas_session_cookies.enc"),
    private val cryptoProvider: SessionCrypto = AndroidKeystoreSessionCrypto()
) : CookieJar {

    private val lock = Any()
    private val cookieStore = ConcurrentHashMap<String, Cookie>()

    init {
        loadFromDisk()
    }

    override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
        if (!isTrustedHttpsUrl(url) || cookies.isEmpty()) return
        synchronized(lock) {
            val now = System.currentTimeMillis()
            var changed = false
            for (cookie in cookies) {
                val key = cookieKey(cookie)
                if (cookie.expiresAt <= now || cookie.value.isEmpty()) {
                    if (cookieStore.remove(key) != null) changed = true
                } else {
                    cookieStore[key] = cookie
                    changed = true
                }
            }
            if (changed) {
                persistToDisk()
            }
        }
    }

    override fun loadForRequest(url: HttpUrl): List<Cookie> {
        if (!isTrustedHttpsUrl(url)) return emptyList()
        synchronized(lock) {
            val now = System.currentTimeMillis()
            val validCookies = mutableListOf<Cookie>()
            var removedExpired = false

            val iterator = cookieStore.entries.iterator()
            while (iterator.hasNext()) {
                val entry = iterator.next()
                val cookie = entry.value
                if (cookie.expiresAt <= now) {
                    iterator.remove()
                    removedExpired = true
                } else if (cookie.matches(url)) {
                    validCookies.add(cookie)
                }
            }

            if (removedExpired) {
                persistToDisk()
            }
            return validCookies
        }
    }

    fun hasActiveCookies(): Boolean {
        synchronized(lock) {
            val now = System.currentTimeMillis()
            return cookieStore.values.any { it.expiresAt > now }
        }
    }

    fun clearAll() {
        synchronized(lock) {
            cookieStore.clear()
            if (storageFile.exists()) {
                storageFile.delete()
            }
        }
    }

    private fun isTrustedHttpsUrl(url: HttpUrl): Boolean {
        return url.isHttps && (url.host.equals(trustedHost, ignoreCase = true) ||
            url.host.endsWith(".$trustedHost", ignoreCase = true))
    }

    private fun cookieKey(cookie: Cookie): String {
        return "${cookie.domain.lowercase()}|${cookie.path}|${cookie.name}"
    }

    private fun persistToDisk() {
        try {
            if (cookieStore.isEmpty()) {
                if (storageFile.exists()) storageFile.delete()
                return
            }
            val array = JSONArray()
            for (cookie in cookieStore.values) {
                val obj = JSONObject().apply {
                    put("name", cookie.name)
                    put("value", cookie.value)
                    put("expiresAt", cookie.expiresAt)
                    put("domain", cookie.domain)
                    put("path", cookie.path)
                    put("secure", cookie.secure)
                    put("httpOnly", cookie.httpOnly)
                    put("hostOnly", cookie.hostOnly)
                }
                array.put(obj)
            }
            val plaintext = array.toString().toByteArray(Charsets.UTF_8)
            val encrypted = cryptoProvider.encrypt(plaintext)
            storageFile.parentFile?.mkdirs()
            val tempFile = File(storageFile.parentFile, "${storageFile.name}.tmp")
            tempFile.writeBytes(encrypted)
            if (!tempFile.renameTo(storageFile)) {
                storageFile.writeBytes(encrypted)
                tempFile.delete()
            }
        } catch (_: Exception) {
            // If Keystore encryption fails, avoid writing plaintext to disk.
        }
    }

    private fun loadFromDisk() {
        synchronized(lock) {
            if (!storageFile.exists()) return
            try {
                val encrypted = storageFile.readBytes()
                if (encrypted.isEmpty()) return
                val decrypted = cryptoProvider.decrypt(encrypted)
                val array = JSONArray(String(decrypted, Charsets.UTF_8))
                val now = System.currentTimeMillis()
                for (i in 0 until array.length()) {
                    val obj = array.optJSONObject(i) ?: continue
                    val expiresAt = obj.optLong("expiresAt", 0L)
                    if (expiresAt <= now) continue
                    val domain = obj.optString("domain")
                    val name = obj.optString("name")
                    val value = obj.optString("value")
                    if (domain.isBlank() || name.isBlank()) continue
                    val builder = Cookie.Builder()
                        .name(name)
                        .value(value)
                        .expiresAt(expiresAt)
                        .path(obj.optString("path", "/"))
                    if (obj.optBoolean("hostOnly", false)) {
                        builder.hostOnlyDomain(domain)
                    } else {
                        builder.domain(domain)
                    }
                    if (obj.optBoolean("secure", true)) builder.secure()
                    if (obj.optBoolean("httpOnly", true)) builder.httpOnly()
                    val cookie = builder.build()
                    cookieStore[cookieKey(cookie)] = cookie
                }
            } catch (_: Exception) {
                // Corrupted or key-invalidated cookie store — wipe cleanly to force re-login.
                cookieStore.clear()
                storageFile.delete()
            }
        }
    }
}

interface SessionCrypto {
    fun encrypt(plaintext: ByteArray): ByteArray
    fun decrypt(payload: ByteArray): ByteArray
}

class AndroidKeystoreSessionCrypto(
    private val keyAlias: String = "shreyas_squad_session_aes256"
) : SessionCrypto {

    private fun getOrCreateKey(): SecretKey {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        val existing = keyStore.getKey(keyAlias, null) as? SecretKey
        if (existing != null) return existing

        val keyGenerator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            ANDROID_KEYSTORE
        )
        val spec = KeyGenParameterSpec.Builder(
            keyAlias,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setRandomizedEncryptionRequired(true)
            .build()
        keyGenerator.init(spec)
        return keyGenerator.generateKey()
    }

    override fun encrypt(plaintext: ByteArray): ByteArray {
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
        val iv = cipher.iv
        val ciphertext = cipher.doFinal(plaintext)
        val buffer = ByteBuffer.allocate(4 + iv.size + ciphertext.size)
        buffer.putInt(iv.size)
        buffer.put(iv)
        buffer.put(ciphertext)
        return Base64.encode(buffer.array(), Base64.NO_WRAP)
    }

    override fun decrypt(payload: ByteArray): ByteArray {
        val raw = Base64.decode(payload, Base64.NO_WRAP)
        val buffer = ByteBuffer.wrap(raw)
        val ivSize = buffer.int
        require(ivSize in 12..16) { "Invalid GCM IV size" }
        val iv = ByteArray(ivSize)
        buffer.get(iv)
        val ciphertext = ByteArray(buffer.remaining())
        buffer.get(ciphertext)

        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv))
        return cipher.doFinal(ciphertext)
    }

    companion object {
        private const val ANDROID_KEYSTORE = "AndroidKeyStore"
        private const val TRANSFORMATION = "AES/GCM/NoPadding"
        private const val GCM_TAG_LENGTH_BITS = 128
    }
}
