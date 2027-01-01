package com.example.di

import android.content.Context
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.okhttp.OkHttpDataSource
import coil.ImageLoader
import coil.memory.MemoryCache
import com.example.BuildConfig
import com.example.data.remote.HrmsApiService
import com.example.data.repository.HrmsRepository
import com.example.data.security.KeystoreCookieJar
import com.example.util.AnnouncementDismissalStore
import com.example.util.ConnectivityObserver
import com.example.util.EphemeralStoryStore
import com.example.util.FileTransferManager
import com.example.util.NotificationHistoryStore
import okhttp3.ConnectionSpec
import okhttp3.Interceptor
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import java.util.concurrent.TimeUnit

@OptIn(UnstableApi::class)
class AppContainer(context: Context) {
    private val appContext = context.applicationContext

    val cookieJar = KeystoreCookieJar(appContext)
    val dismissalStore = AnnouncementDismissalStore(appContext)
    val notificationHistoryStore = NotificationHistoryStore(appContext)
    val ephemeralStoryStore = EphemeralStoryStore(appContext)
    val connectivityObserver = ConnectivityObserver(appContext)

    private val headerInterceptor = Interceptor { chain ->
        val original = chain.request()
        // Enforce HTTPS-only connections strictly to hrms.shreyasops.com
        if (!original.url.isHttps) {
            throw SecurityException("Cleartext HTTP requests are prohibited in Shreyas Squad.")
        }
        val isRawMedia = original.url.encodedPath.contains("/api/employee/squad-media")
        val builder = original.newBuilder()
            .header("X-Requested-With", "ShreyasHRMS")
            .header("Cache-Control", "no-store")
            // Explicitly omit Origin and Sec-Fetch-Site per native client contract
            .removeHeader("Origin")
            .removeHeader("Sec-Fetch-Site")
            .removeHeader("Authorization")
        if (!isRawMedia && original.header("Accept") == null) {
            builder.header("Accept", "application/json")
        }
        chain.proceed(builder.build())
    }

    /**
     * Single shared OkHttp client for all authenticated JSON calls, Coil images, and Media3 range requests.
     * - Redirects disabled for API calls to prevent cross-origin cookie leakage.
     * - Zero HTTP body / cookie / credential logging.
     * - Finite timeouts (30s read, 60s write for raw media).
     */
    val okHttpClient: OkHttpClient = OkHttpClient.Builder()
        .cookieJar(cookieJar)
        .connectionSpecs(listOf(ConnectionSpec.MODERN_TLS, ConnectionSpec.COMPATIBLE_TLS))
        .followRedirects(false)
        .followSslRedirects(false)
        .addInterceptor(headerInterceptor)
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .writeTimeout(60, TimeUnit.SECONDS)
        .retryOnConnectionFailure(false)
        .build()

    /**
     * Memory-only Coil ImageLoader so authenticated employee photos and media
     * are never persisted unencrypted to disk cache.
     */
    val imageLoader: ImageLoader = ImageLoader.Builder(appContext)
        .okHttpClient(okHttpClient)
        .memoryCache {
            MemoryCache.Builder(appContext)
                .maxSizePercent(0.22)
                .build()
        }
        .diskCache(null)
        .crossfade(true)
        .respectCacheHeaders(false)
        .build()

    val mediaDataSourceFactory: OkHttpDataSource.Factory = OkHttpDataSource.Factory(okHttpClient)

    private val retrofit: Retrofit = Retrofit.Builder()
        .baseUrl(BuildConfig.HRMS_BASE_URL)
        .client(okHttpClient)
        .build()

    val apiService: HrmsApiService = retrofit.create(HrmsApiService::class.java)

    val fileTransferManager = FileTransferManager(appContext)

    val repository = HrmsRepository(
        context = appContext,
        api = apiService,
        cookieJar = cookieJar,
        fileTransferManager = fileTransferManager,
        clearImageCache = {
            imageLoader.memoryCache?.clear()
        }
    )
}
