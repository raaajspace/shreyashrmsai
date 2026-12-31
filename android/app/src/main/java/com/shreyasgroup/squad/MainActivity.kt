package com.shreyasgroup.squad

import android.Manifest
import android.app.Activity
import android.app.KeyguardManager
import android.hardware.biometrics.BiometricPrompt
import android.hardware.biometrics.BiometricManager
import android.app.AlertDialog
import android.content.*
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.*
import android.net.http.SslError
import android.os.*
import android.provider.MediaStore
import android.view.*
import android.webkit.*
import android.widget.*
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

class MainActivity : Activity() {
    private val portal = "https://hrms.shreyasops.com/employee"
    private val host = "hrms.shreyasops.com"
    private val red = Color.rgb(233, 199, 0)
    private lateinit var web: WebView
    private lateinit var root: FrameLayout
    private lateinit var loading: ProgressBar
    private lateinit var overlay: LinearLayout
    private lateinit var title: TextView
    private lateinit var body: TextView
    private lateinit var retry: Button
    private lateinit var connectivity: ConnectivityManager
    private var pendingWebCamera: PermissionRequest? = null
    private var picker: ValueCallback<Array<Uri>>? = null
    private var pendingChooser: WebChromeClient.FileChooserParams? = null
    private var captureUri: Uri? = null
    private var error = false
    private var appLocked = false
    private var authenticating = false
    private var backgroundAt = 0L
    private var authenticationCancellation: CancellationSignal? = null
        private var lastUrl = portal
    private val networkCallback = object : ConnectivityManager.NetworkCallback() {
        override fun onLost(network: Network) { runOnUiThread { if (!isOnline()) showError("You're offline", "Check your internet connection, then try again.") } }
        override fun onAvailable(network: Network) { runOnUiThread { if (error) retry.isEnabled = true } }
    }
    private fun trusted(uri: Uri): Boolean = uri.scheme.equals("https", true) &&
        uri.host.equals(host, true) && (uri.port == -1 || uri.port == 443) && uri.userInfo == null
    private fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()
    private fun isOnline(): Boolean {
        val caps = connectivity.getNetworkCapabilities(connectivity.activeNetwork)
        return caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true
    }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE or WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED)
        window.statusBarColor = Color.rgb(16,16,16)
        window.navigationBarColor = Color.rgb(16,16,16)
        window.decorView.systemUiVisibility = 0
        root = FrameLayout(this).apply { setBackgroundColor(Color.rgb(16,16,16)) }
        if (Build.VERSION.SDK_INT >= 35) {
            root.setOnApplyWindowInsetsListener { view, insets ->
                val edges = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
                view.setPadding(edges.left, edges.top, edges.right, edges.bottom)
                insets
            }
        }
        web = WebView(this).apply {
            setBackgroundColor(Color.rgb(16,16,16))
            overScrollMode = View.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
        }
        root.addView(web, FrameLayout.LayoutParams(-1, -1))
        loading = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            progressTintList = android.content.res.ColorStateList.valueOf(red)
        }
        root.addView(loading, FrameLayout.LayoutParams(-1, dp(3), Gravity.TOP))
        overlay = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(30), dp(20), dp(30), dp(20))
            setBackgroundColor(Color.rgb(16,16,16))
            isClickable = true
        }
        val logo = ImageView(this).apply { setImageResource(R.drawable.squad_wordmark); scaleType = ImageView.ScaleType.FIT_CENTER }
        overlay.addView(logo, LinearLayout.LayoutParams(dp(250), dp(130)).apply { bottomMargin = dp(20) })
        title = TextView(this).apply { text = "Shreyas Squad"; textSize = 29f; setTextColor(Color.WHITE); typeface = android.graphics.Typeface.DEFAULT_BOLD; gravity = Gravity.CENTER }
        body = TextView(this).apply { text = "Connecting to your employee portal…"; textSize = 15f; setTextColor(Color.LTGRAY); gravity = Gravity.CENTER }
        retry = Button(this).apply { text = "Try again"; visibility = View.GONE; setOnClickListener { if (appLocked) { authenticateDevice(); return@setOnClickListener }; if (isOnline()) { this@MainActivity.error = false; showSplash(); web.loadUrl(lastUrl) } else showError("You're offline", "Check your internet connection, then try again.") } }
        overlay.addView(title)
        overlay.addView(body, LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(10); bottomMargin = dp(18) })
        overlay.addView(retry)
        root.addView(overlay, FrameLayout.LayoutParams(-1, -1))
        setContentView(root)
        connectivity = getSystemService(ConnectivityManager::class.java)
        appLocked = getSystemService(KeyguardManager::class.java).isDeviceSecure
        if (appLocked) showLock()
        runCatching { connectivity.registerDefaultNetworkCallback(networkCallback) }
        configureWeb()
        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        if (web.url == null) {
            if (isOnline()) web.loadUrl(portal) else showError("You're offline", "Check your internet connection, then try again.")
        }
    }
    private fun showLock() {
        appLocked = true
        web.visibility = View.INVISIBLE
        overlay.visibility = View.VISIBLE
        title.text = "Unlock Shreyas Squad"
        body.text = "Confirm your device fingerprint, face or screen lock."
        retry.text = "Unlock"
        retry.visibility = View.VISIBLE
    }
    private fun unlock() {
        appLocked = false
        authenticating = false
        authenticationCancellation = null
        web.visibility = View.VISIBLE
        retry.text = "Try again"
        overlay.visibility = View.GONE
        if (!isOnline()) showError("You're offline", "Check your internet connection, then try again.")
        else if (web.url == null) { showSplash(); web.loadUrl(portal) }
        refreshPush()
    }
    private fun authenticateDevice() {
        if (!appLocked || authenticating || isFinishing) return
        val keyguard = getSystemService(KeyguardManager::class.java)
        if (!keyguard.isDeviceSecure) { unlock(); return }
        authenticating = true
        try {
            val builder = BiometricPrompt.Builder(this).setTitle("Unlock Shreyas Squad").setSubtitle("Protect your HRMS records")
            if (Build.VERSION.SDK_INT >= 30) builder.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG or BiometricManager.Authenticators.DEVICE_CREDENTIAL)
            else builder.setDeviceCredentialAllowed(true)
            val cancel = CancellationSignal()
            authenticationCancellation = cancel
            builder.build().authenticate(cancel, mainExecutor, object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) { unlock() }
                override fun onAuthenticationError(code: Int, message: CharSequence) { authenticating = false; authenticationCancellation = null; if (appLocked) showLock() }
            })
        } catch (_: Exception) {
            authenticating = false
            @Suppress("DEPRECATION") val intent = keyguard.createConfirmDeviceCredentialIntent("Unlock Shreyas Squad", "Confirm your screen lock")
            if (intent != null) { authenticating = true; startActivityForResult(intent, 91) } else showLock()
        }
    }
    private fun refreshPush() {
        // Optional Firebase flavor; no token or Google SDK in the standalone build.
        if (appLocked || !trusted(Uri.parse(web.url ?: ""))) return
        runCatching { Class.forName("com.shreyasgroup.squad.FirebasePush").getMethod("initialize", Activity::class.java, WebView::class.java).invoke(null, this, web) }
    }
    override fun onResume() {
        super.onResume()
        if (::web.isInitialized) {
            if (backgroundAt > 0 && SystemClock.elapsedRealtime()-backgroundAt > 60000 && getSystemService(KeyguardManager::class.java).isDeviceSecure) showLock()
            backgroundAt = 0
            if (appLocked) authenticateDevice() else refreshPush()
        }
    }
    override fun onStop() { super.onStop(); backgroundAt = SystemClock.elapsedRealtime() }
    private fun showSplash() {
        overlay.visibility = View.VISIBLE
        title.text = "Shreyas Squad"
        body.text = "Connecting to your employee portal…"
        retry.visibility = View.GONE
    }
    private fun showError(heading: String, message: String) {
        if (isFinishing || isDestroyed || appLocked) return
        error = true
        overlay.visibility = View.VISIBLE
        title.text = heading
        body.text = message
        retry.visibility = View.VISIBLE
        retry.isEnabled = true
        loading.visibility = View.GONE
    }
    private fun configureWeb() {
        WebView.setWebContentsDebuggingEnabled(false)
        CookieManager.getInstance().apply { setAcceptCookie(true); setAcceptThirdPartyCookies(web, false) }
        web.settings.apply {
            javaScriptEnabled = true
            userAgentString = userAgentString + " ShreyasSquad/2.2-test"
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(false)
            safeBrowsingEnabled = true
            mediaPlaybackRequiresUserGesture = true
            cacheMode = WebSettings.LOAD_DEFAULT
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (!request.isForMainFrame) return false
                val uri = request.url
                if (trusted(uri)) return false
                if (request.hasGesture() && uri.scheme?.lowercase(Locale.ROOT) in listOf("https","mailto","tel")) {
                    val action = if (uri.scheme == "tel") Intent.ACTION_DIAL else Intent.ACTION_VIEW
                    runCatching { startActivity(Intent(action, uri)) }.onFailure { toast("No app available for this link") }
                } else toast("External navigation blocked")
                return true
            }
            override fun onPageStarted(view: WebView, url: String, favicon: android.graphics.Bitmap?) {
                if (!trusted(Uri.parse(url))) { view.stopLoading(); showError("Link blocked", "Only the secure Shreyas employee portal can open inside the app."); return }
                lastUrl = url
                error = false
                loading.visibility = View.VISIBLE
            }
            override fun onPageCommitVisible(view: WebView, url: String) {
                if (!error && !appLocked && trusted(Uri.parse(url))) overlay.visibility = View.GONE
            }
            override fun onPageFinished(view: WebView, url: String) {
                CookieManager.getInstance().flush()
                if (trusted(Uri.parse(url))) view.evaluateJavascript("(function(){if(window.__squadBlobDelay)return;window.__squadBlobDelay=true;var revoke=URL.revokeObjectURL.bind(URL);URL.revokeObjectURL=function(u){setTimeout(function(){revoke(u)},60000)}})()", null)
                if (!error && trusted(Uri.parse(url)) && !appLocked) { overlay.visibility = View.GONE; loading.visibility = View.GONE }; if (trusted(Uri.parse(url)) && !appLocked) refreshPush()
            }
            override fun onReceivedError(view: WebView, request: WebResourceRequest, failure: WebResourceError) {
                if (request.isForMainFrame) showError("Unable to connect", if (!isOnline()) "Check your internet connection, then try again." else "The employee portal could not load. Please try again.")
            }
            override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
                if (request.isForMainFrame && response.statusCode >= 500) showError("Portal unavailable", "Please try again in a moment.")
            }
            override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, failure: SslError) {
                handler.cancel()
                showError("Secure connection failed", "The portal certificate could not be verified. Please try again later.")
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView, progress: Int) {
                loading.progress = progress
                if (progress == 100) loading.visibility = View.GONE
            }
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    if (!trusted(request.origin) || !request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) { request.deny(); return@runOnUiThread }
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
                    } else {
                        pendingWebCamera?.deny()
                        pendingWebCamera = request
                        requestPermissions(arrayOf(Manifest.permission.CAMERA), 11)
                    }
                }
            }
            override fun onPermissionRequestCanceled(request: PermissionRequest) { if (pendingWebCamera == request) pendingWebCamera = null }
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                picker?.onReceiveValue(null)
                picker = callback
                if (!trusted(Uri.parse(view.url ?: ""))) { finishPicker(null); return true }
                val image = params.acceptTypes.any { it.startsWith("image/") || it == ".jpg" || it == ".png" }
                if (image && params.isCaptureEnabled && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                    pendingChooser = params
                    requestPermissions(arrayOf(Manifest.permission.CAMERA), 12)
                } else if (image && params.isCaptureEnabled) launchCamera(params)
                else launchPicker(params)
                return true
            }
        }
        web.setDownloadListener { url, ua, disposition, mime, _ ->
            val uri = Uri.parse(url)
            if (trusted(uri)) download(uri, ua, disposition, mime)
            else if (url.startsWith("blob:https://$host/") && trusted(Uri.parse(web.url ?: ""))) saveBlob(url, disposition, mime)
            else toast("Download blocked: untrusted source")
        }
    }
    private fun launchPicker(params: WebChromeClient.FileChooserParams) {
        val accept = params.acceptTypes.filter { it.isNotBlank() }
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = if (accept.size == 1 && accept[0].contains("/")) accept[0] else "*/*"
            if (accept.size > 1) putExtra(Intent.EXTRA_MIME_TYPES, accept.filter { it.contains("/") }.toTypedArray())
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE)
        }
        runCatching { startActivityForResult(intent, 21) }.onFailure { finishPicker(null); toast("No file picker available") }
    }
    private fun launchCamera(params: WebChromeClient.FileChooserParams) {
        val values = ContentValues().apply {
            put(MediaStore.Images.Media.DISPLAY_NAME, "Shreyas-upload-${System.currentTimeMillis()}.jpg")
            put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
            put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Shreyas Squad")
        }
        captureUri = runCatching { contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values) }.getOrNull()
        val uri = captureUri
        if (uri == null) { launchPicker(params); return }
        val intent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
            putExtra(MediaStore.EXTRA_OUTPUT, uri)
            clipData = ClipData.newRawUri("Camera", uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
        }
        runCatching { startActivityForResult(intent, 22) }.onFailure { contentResolver.delete(uri, null, null); captureUri = null; launchPicker(params) }
    }
    private fun finishPicker(uris: Array<Uri>?) { picker?.onReceiveValue(uris); picker = null }
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        when (requestCode) {
            91 -> { authenticating = false; if (resultCode == RESULT_OK) unlock() else showLock() }
            21 -> finishPicker(if (resultCode == RESULT_OK) WebChromeClient.FileChooserParams.parseResult(resultCode, data)?.filter { it.scheme == "content" }?.toTypedArray() else null)
            22 -> {
                val uri = captureUri
                captureUri = null
                if (resultCode == RESULT_OK && uri != null) finishPicker(arrayOf(uri))
                else { if (uri != null) runCatching { contentResolver.delete(uri, null, null) }; finishPicker(null) }
            }
        }
    }
    override fun onRequestPermissionsResult(code: Int, permissions: Array<String>, results: IntArray) {
        super.onRequestPermissionsResult(code, permissions, results)
        if (code == 93) { if (results.firstOrNull() == PackageManager.PERMISSION_GRANTED) refreshPush(); return }
        val granted = results.firstOrNull() == PackageManager.PERMISSION_GRANTED
        when (code) {
            11 -> { pendingWebCamera?.let { if (granted && trusted(it.origin) && trusted(Uri.parse(web.url ?: ""))) it.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) else it.deny() }; pendingWebCamera = null }
            12 -> { pendingChooser?.let { if (granted) launchCamera(it) else launchPicker(it) }; pendingChooser = null }
        }
    }
    private fun filename(url: String, disposition: String?, mime: String?): String {
        val name = URLUtil.guessFileName(url, disposition, mime)
        return name.replace(Regex("[^a-zA-Z0-9._ ()-]"), "_").take(120).trim('.').ifBlank { "Shreyas-document" }
    }
    private fun download(uri: Uri, ua: String?, disposition: String?, mime: String?) {
        val name = filename(uri.toString(), disposition, mime)
        // App-private credential handling; no credentials are sent to other download origins.

        Thread {
            try {
                var current = uri
                var connection: java.net.HttpURLConnection? = null
                for (attempt in 0..5) {
                    check(trusted(current))
                    val c = java.net.URL(current.toString()).openConnection() as java.net.HttpURLConnection
                    c.instanceFollowRedirects = false
                    c.connectTimeout = 15000; c.readTimeout = 30000
                    if (!ua.isNullOrBlank()) c.setRequestProperty("User-Agent", ua)
                    val cookie = CookieManager.getInstance().getCookie(current.toString())
                    if (!cookie.isNullOrBlank()) c.setRequestProperty("Cookie", cookie)
                    val status = c.responseCode
                    if (status in 300..399) {
                        val location = c.getHeaderField("Location") ?: error("Redirect missing")
                        current = Uri.parse(java.net.URL(java.net.URL(current.toString()), location).toString())
                        c.disconnect()
                        continue
                    }
                    if (status !in 200..299) { c.disconnect(); error("Download failed") }
                    connection = c
                    break
                }
                val c = connection ?: error("Too many redirects")
                try { c.inputStream.use { input -> storeDownload(name, mime ?: c.contentType ?: "application/octet-stream") { out -> input.copyTo(out) } } }
                finally { c.disconnect() }
                runOnUiThread { toast("Saved to Downloads: $name") }
            } catch (_: Exception) { runOnUiThread { toast("Download failed. Sign in again or retry.") } }
        }.start()
    }
    private fun storeDownload(name: String, mime: String, writer: (java.io.OutputStream) -> Unit) {
        val values = ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, name)
            put(MediaStore.Downloads.MIME_TYPE, mime.substringBefore(';'))
            put(MediaStore.Downloads.RELATIVE_PATH, "Download/Shreyas Squad")
            put(MediaStore.Downloads.IS_PENDING, 1)
        }
        val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: error("Could not create file")
        try {
            contentResolver.openOutputStream(uri)?.use(writer) ?: error("Could not open file")
            contentResolver.update(uri, ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }, null, null)
        } catch (e: Exception) { contentResolver.delete(uri, null, null); throw e }
    }
    private fun saveBlob(url: String, disposition: String?, mime: String?) {
        // A synchronous JS request scoped to the current page, no exposed JS bridge.
        val script = "(function(){try{var x=new XMLHttpRequest();x.open('GET',"+JSONObject.quote(url)+",false);x.overrideMimeType('text/plain; charset=x-user-defined');x.send();if((x.status!==200&&x.status!==0)||x.responseText.length>20971520)return null;var s=x.responseText,b='';for(var i=0;i<s.length;i++)b+=String.fromCharCode(s.charCodeAt(i)&255);return btoa(b);}catch(e){return null;}})()"
        web.evaluateJavascript(script) { result ->
            if (result == null || result == "null") { toast("Unable to save this document"); return@evaluateJavascript }
            val name = filename(url, disposition, mime)
            Thread {
                try {
                    val encoded = JSONArray("[$result]").getString(0)
                    val bytes = android.util.Base64.decode(encoded, android.util.Base64.DEFAULT)
                    storeDownload(name, mime ?: "application/octet-stream") { it.write(bytes) }
                    runOnUiThread { toast("Saved to Downloads: $name") }
                } catch (_: Exception) { runOnUiThread { toast("Unable to save this document") } }
            }.start()
        }
    }
    private fun toast(message: String) { Toast.makeText(this, message, Toast.LENGTH_LONG).show() }
    override fun onBackPressed() {
        if (appLocked) { finish(); return }
        if (error) { if (web.canGoBack()) { error = false; overlay.visibility = View.GONE; web.goBack() } else confirmExit() }
        else if (web.canGoBack()) web.goBack() else confirmExit()
    }
    private fun confirmExit() { AlertDialog.Builder(this).setTitle("Close Shreyas Squad?").setNegativeButton("Stay", null).setPositiveButton("Close") { _, _ -> finish() }.show() }
    override fun onSaveInstanceState(outState: Bundle) { web.saveState(outState); super.onSaveInstanceState(outState) }
    override fun onPause() { CookieManager.getInstance().flush(); super.onPause() }
    override fun onDestroy() {
        runCatching { connectivity.unregisterNetworkCallback(networkCallback) }
        authenticationCancellation?.cancel()
        pendingWebCamera?.deny()
        finishPicker(null)
        web.stopLoading(); web.destroy()
        super.onDestroy()
    }
}
