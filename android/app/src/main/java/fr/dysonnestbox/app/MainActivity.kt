// Dyson-Nestbox for Android: connects to dyson-nestbox.fr or any school's own installation, takes on that
// school's name, logo and colours, and shows its Dyson-Nestbox with the phone's camera, microphone and files.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
package fr.dysonnestbox.app

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.net.ConnectivityManager
import android.net.Network
import android.view.View
import android.webkit.WebChromeClient.CustomViewCallback
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import android.webkit.CookieManager
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient.FileChooserParams
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions
import kotlinx.coroutines.launch

enum class Screen { Setup, Schools, Web }

class MainActivity : ComponentActivity() {
    lateinit var store: SchoolStore
    var managed by mutableStateOf(Managed(null, lockServer = false, sharedTablet = false))
    var school by mutableStateOf<School?>(null)
    var screen by mutableStateOf(Screen.Setup)
    var web by mutableStateOf<WebController?>(null)
    var loading by mutableStateOf(false)
    var offline by mutableStateOf(false)
    var checking by mutableStateOf(false)
    var setupError by mutableStateOf<String?>(null)
    /** A school waiting for "Is this your school?" – and the page to open once confirmed. */
    var confirm by mutableStateOf<Pair<School, String>?>(null)
    var showAbout by mutableStateOf(false)
    // "Capture now, add later" (1.3.0, see Capture.kt)
    val captures by lazy { CaptureStore(this) }
    var showCapture by mutableStateOf(false)
    var captureList by mutableStateOf<List<Captured>>(emptyList())
    var recording by mutableStateOf(false)
    private val recorder by lazy { VoiceRecorder(this) }
    private var pendingPhoto: java.io.File? = null
    private val photoLauncher = registerForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        val f = pendingPhoto; pendingPhoto = null
        val origin = currentOrigin(); val user = origin?.let { captures.userFor(it) }
        if (ok && f != null && f.length() > 0 && origin != null && user != null) captures.add(origin, user, "photo", f) else f?.delete()
        refreshCaptures(); uploadCaptures()
    }
    var schools by mutableStateOf<List<School>>(emptyList())
    /** A video playing full screen (handed over by the page), shown above everything else. */
    var fullscreenView by mutableStateOf<View?>(null)
    private var fullscreenCallback: CustomViewCallback? = null
    private var networkCallback: ConnectivityManager.NetworkCallback? = null

    @Volatile private var originNow: String? = null
    fun currentOrigin(): String? = originNow

    // ---- Activity results -----------------------------------------------------------------------------
    private val qrLauncher = registerForActivityResult(ScanContract()) { r -> r.contents?.let { handleScanned(it) } }

    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var captureOutput: Uri? = null
    private val fileLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val cb = fileCallback ?: return@registerForActivityResult
        fileCallback = null
        if (res.resultCode != RESULT_OK) { cb.onReceiveValue(null); return@registerForActivityResult }
        val data = res.data
        val clip = data?.clipData
        val picked: List<Uri> = when {
            clip != null -> (0 until clip.itemCount).map { clip.getItemAt(it).uri }
            data?.data != null -> listOf(data.data!!)
            captureOutput != null && hasContent(captureOutput!!) -> listOf(captureOutput!!)
            else -> emptyList()
        }
        cb.onReceiveValue(if (picked.isEmpty()) null else picked.toTypedArray())
    }

    private var permissionCallback: ((Map<String, Boolean>) -> Unit)? = null
    private val permissionLauncher = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { grants ->
        permissionCallback?.invoke(grants); permissionCallback = null
    }

    // ---- Start -----------------------------------------------------------------------------------------
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        store = SchoolStore(this)
        managed = readManaged(this)
        schools = store.all()
        // Shared tablets: nobody stays signed in once the app is closed.
        if (managed.sharedTablet) CookieManager.getInstance().removeAllCookies(null)

        val forced = managed.serverUrl
        val saved = store.current()
        when {
            forced != null -> {
                val known = store.all().firstOrNull { it.origin == forced }
                if (known != null) connect(known) else lifecycleScope.launch {
                    // Set by the school's device management: trusted, no "is this your school?" question.
                    val s = (lookUpSchool(forced) as? Lookup.Found)?.school ?: School(forced, forced.removePrefix("https://"))
                    connect(s)
                }
            }
            saved != null -> connect(saved)
            else -> screen = Screen.Setup
        }
        handleIntent(intent)
        watchNetwork()
        setContent { NestboxRoot(this) }
    }

    /** When the connection comes back, the page sends the work saved while offline (web/js/outbox.js). */
    private fun watchNetwork() {
        val cm = getSystemService(ConnectivityManager::class.java) ?: return
        val cb = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) { runOnUiThread { flushOutbox() } }
        }
        runCatching { cm.registerDefaultNetworkCallback(cb); networkCallback = cb }
    }

    fun flushOutbox() {
        web?.webView?.evaluateJavascript("window.nestboxFlushOutbox && window.nestboxFlushOutbox()", null)
        uploadCaptures()
    }

    // ---- Capture now, add later (1.3.0) ------------------------------------------------------------------
    fun refreshCaptures() { captureList = captures.all() }
    fun openCapture() { refreshCaptures(); showCapture = true }
    fun closeCapture() { if (recording) stopCaptureRecording(); showCapture = false }

    fun takeCapturePhoto() {
        val origin = currentOrigin() ?: return
        if (captures.userFor(origin) == null) return
        val go = {
            val f = captures.newFile("jpg")
            pendingPhoto = f
            runCatching { photoLauncher.launch(androidx.core.content.FileProvider.getUriForFile(this, "${packageName}.files", f)) }
                .onFailure { pendingPhoto = null; f.delete() }
        }
        // The app declares the camera permission, so Android asks for it before another app may take the photo.
        if (granted(Manifest.permission.CAMERA)) go()
        else askPermissions(arrayOf(Manifest.permission.CAMERA)) { g -> if (g[Manifest.permission.CAMERA] == true) go() else toast(R.string.camera_denied) }
    }

    fun startCaptureRecording() {
        val go = {
            runCatching { recorder.start(captures.newFile("m4a")); recording = true }.onFailure { toast(R.string.mic_denied) }
        }
        if (granted(Manifest.permission.RECORD_AUDIO)) go()
        else askPermissions(arrayOf(Manifest.permission.RECORD_AUDIO)) { g -> if (g[Manifest.permission.RECORD_AUDIO] == true) go() else toast(R.string.mic_denied) }
    }

    fun stopCaptureRecording() {
        recording = false
        val f = recorder.stop() ?: return
        val origin = currentOrigin(); val user = origin?.let { captures.userFor(it) }
        if (origin != null && user != null) captures.add(origin, user, "audio", f) else f.delete()
        refreshCaptures(); uploadCaptures()
    }

    fun deleteCapture(c: Captured) { captures.remove(c); refreshCaptures() }

    /** Sends what was captured, when online and the same person is signed in; the website then shows it. */
    fun uploadCaptures(manual: Boolean = false) {
        val origin = currentOrigin() ?: return
        if (captures.forOrigin(origin).isEmpty()) return
        lifecycleScope.launch {
            val n = CaptureUpload.run(captures, origin)
            refreshCaptures()
            if (n > 0) web?.webView?.evaluateJavascript("window.nestboxCaptured && window.nestboxCaptured($n)", null)
            if (manual) toast(if (n > 0) getString(R.string.capture_sent, n) else getString(R.string.capture_not_sent))
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent)
    }

    private fun handleIntent(i: Intent?) {
        // A tapped notification: open that school.
        val fromNotification = i?.getStringExtra(News.EXTRA_ORIGIN)
        if (fromNotification != null) {
            val s = store.all().firstOrNull { it.origin == fromNotification }
            if (s != null) { if (s.origin == school?.origin) reload() else connect(s) }
            return
        }
        val data = i?.data ?: return
        when (data.scheme) {
            "dysonnestbox" -> handleConnectLink(data.toString())
            "https" -> handleScanned(data.toString())
        }
    }

    override fun onResume() {
        super.onResume()
        web?.webView?.onResume()
        refreshBranding()
        flushOutbox()
    }

    override fun onPause() {
        super.onPause()
        web?.webView?.onPause()
        CookieManager.getInstance().flush()
    }

    override fun onDestroy() {
        networkCallback?.let { cb -> runCatching { getSystemService(ConnectivityManager::class.java)?.unregisterNetworkCallback(cb) } }
        if (recording) runCatching { recorder.stop() }
        if (isFinishing && managed.sharedTablet) {
            CookieManager.getInstance().removeAllCookies(null)
            store.all().forEach { captures.setUser(it.origin, null) } // nobody stays signed in; captures wait for their owner
        }
        web?.destroy()
        printView?.destroy(); printView = null
        super.onDestroy()
    }

    // ---- Schools --------------------------------------------------------------------------------------
    /** Opens a school (saving its name and branding) and shows its Dyson-Nestbox. */
    fun connect(s: School, url: String = "${s.origin}/") {
        store.save(s)
        schools = store.all()
        school = s
        originNow = s.origin
        if (web?.origin != s.origin) {
            web?.destroy()
            web = WebController(this, s.origin).also { c ->
                c.onLoading = { loading = it }
                c.onOffline = { offline = it }
            }
        }
        offline = false
        web?.load(url)
        screen = Screen.Web
        confirm = null
    }

    /** Whatever was typed on the set-up screen. */
    fun connectTyped(text: String) {
        val origin = normaliseServer(text)
        if (origin == null) { setupError = getString(R.string.err_address); return }
        lookUpAndConfirm(origin, "$origin/")
    }

    fun useDefault() = lookUpAndConfirm(BuildConfig.DEFAULT_SERVER, "${BuildConfig.DEFAULT_SERVER}/")

    /** Looks the address up and asks "Is this your school?" before connecting. */
    private fun lookUpAndConfirm(origin: String, target: String) {
        if (managed.lockServer && school != null && origin != school?.origin) { toast(R.string.locked_note); return }
        setupError = null
        checking = true
        lifecycleScope.launch {
            val r = lookUpSchool(origin)
            checking = false
            when (r) {
                is Lookup.Found -> {
                    if (r.school.origin == school?.origin) connect(r.school, target) else confirm = r.school to target
                }
                Lookup.NotNestbox -> setupError = getString(R.string.err_not_nestbox)
                Lookup.TooOld -> setupError = getString(R.string.err_too_old)
                is Lookup.Unreachable -> setupError = getString(R.string.err_unreachable)
            }
            setupError?.let { if (screen == Screen.Web) toast(it) }
        }
    }

    /** A QR code (class poster, home card, staff set-up QR) or a link to a school's Dyson-Nestbox. */
    fun handleScanned(text: String) {
        val origin = normaliseServer(text)
        if (origin == null) { toast(R.string.err_address); return }
        val target = if (text.startsWith("https://", ignoreCase = true)) text else "$origin/"
        if (origin == school?.origin) { web?.load(target); screen = Screen.Web; return }
        lookUpAndConfirm(origin, target)
    }

    fun handleConnectLink(link: String) {
        val origin = normaliseServer(link)
        if (origin == null) { toast(R.string.err_address); return }
        lookUpAndConfirm(origin, "$origin/")
    }

    fun openSchool(s: School) = connect(s)

    fun removeSchool(s: School) {
        if (managed.lockServer) return
        store.remove(s.origin)
        schools = store.all()
        if (school?.origin == s.origin) {
            web?.destroy(); web = null; school = null; originNow = null
            screen = if (schools.isEmpty()) Screen.Setup else Screen.Schools
        }
    }

    fun showSchools() { if (!managed.lockServer) screen = Screen.Schools }

    /** Updates the school's name, logo and colours if they changed on the server. */
    private fun refreshBranding() {
        val s = school ?: return
        lifecycleScope.launch {
            val fresh = (lookUpSchool(s.origin) as? Lookup.Found)?.school ?: return@launch
            if (fresh != s && fresh.origin == school?.origin) {
                store.save(fresh, open = false); school = fresh; schools = store.all()
            }
        }
    }

    // ---- Things the page asks for ---------------------------------------------------------------------
    fun startQrScan() {
        qrLauncher.launch(
            ScanOptions().setDesiredBarcodeFormats(ScanOptions.QR_CODE).setPrompt(getString(R.string.qr_prompt))
                .setBeepEnabled(false).setOrientationLocked(false)
        )
    }

    fun openInBrowser(url: String) {
        runCatching { CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(this, Uri.parse(url)) }
            .onFailure { runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } }
    }

    fun reload() { offline = false; web?.webView?.reload() }

    // ---- Calendar and printing (app 1.2.0) --------------------------------------------------------------
    fun addToCalendar(e: org.json.JSONObject) {
        val i = Intent(Intent.ACTION_INSERT).setData(android.provider.CalendarContract.Events.CONTENT_URI)
            .putExtra(android.provider.CalendarContract.Events.TITLE, e.optString("title").take(200))
            .putExtra(android.provider.CalendarContract.Events.EVENT_LOCATION, e.optString("place").take(200))
            .putExtra(android.provider.CalendarContract.Events.DESCRIPTION, e.optString("details").take(5000))
            .putExtra(android.provider.CalendarContract.EXTRA_EVENT_BEGIN_TIME, e.optLong("start"))
            .putExtra(android.provider.CalendarContract.EXTRA_EVENT_END_TIME, e.optLong("end"))
            .putExtra(android.provider.CalendarContract.EXTRA_EVENT_ALL_DAY, e.optBoolean("allDay"))
        runCatching { startActivity(i) }.onFailure { Toast.makeText(this, R.string.no_calendar_app, Toast.LENGTH_LONG).show() }
    }

    /** A webcal:// link (the private calendar link): needs an app that subscribes to calendars, such as ICSx⁵. */
    fun openCalendarFeed(url: String) {
        runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
            .onFailure { Toast.makeText(this, R.string.no_calendar_subscribe_app, Toast.LENGTH_LONG).show() }
    }

    private var printView: android.webkit.WebView? = null

    /** Loads the page in a hidden WebView (same sign-in cookies) and hands it to Android's printing. */
    @android.annotation.SuppressLint("SetJavaScriptEnabled")
    fun printPage(path: String, title: String) {
        val origin = currentOrigin() ?: return
        printView?.destroy()
        val v = android.webkit.WebView(this)
        v.settings.javaScriptEnabled = false
        v.settings.allowFileAccess = false
        v.webViewClient = object : android.webkit.WebViewClient() {
            override fun shouldOverrideUrlLoading(view: android.webkit.WebView, request: android.webkit.WebResourceRequest) = true
            override fun onPageFinished(view: android.webkit.WebView, url: String?) {
                if (printView !== view) return
                val pm = getSystemService(android.content.Context.PRINT_SERVICE) as android.print.PrintManager
                val name = title.ifBlank { "Dyson-Nestbox" }
                pm.print(name, view.createPrintDocumentAdapter(name), android.print.PrintAttributes.Builder().setMediaSize(android.print.PrintAttributes.MediaSize.ISO_A4).build())
            }
        }
        printView = v
        Toast.makeText(this, R.string.preparing_print, Toast.LENGTH_SHORT).show()
        v.loadUrl(origin + path)
    }

    // ---- Full-screen video --------------------------------------------------------------------------
    fun enterFullscreen(view: View, callback: CustomViewCallback) {
        if (fullscreenView != null) { callback.onCustomViewHidden(); return }
        fullscreenView = view
        fullscreenCallback = callback
        WindowCompat.getInsetsController(window, window.decorView).apply {
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            hide(WindowInsetsCompat.Type.systemBars())
        }
    }

    /** fromPage: the video's own button closed it (the page already knows); otherwise tell the page. */
    fun leaveFullscreen(fromPage: Boolean = false) {
        if (fullscreenView == null) return
        val cb = fullscreenCallback
        fullscreenView = null
        fullscreenCallback = null
        WindowCompat.getInsetsController(window, window.decorView).show(WindowInsetsCompat.Type.systemBars())
        if (!fromPage) cb?.onCustomViewHidden()
    }

    // ---- Notifications ------------------------------------------------------------------------------
    fun askNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33 && !granted(Manifest.permission.POST_NOTIFICATIONS)) {
            askPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS)) { g ->
                if (g[Manifest.permission.POST_NOTIFICATIONS] != true) toast(R.string.notify_denied)
            }
        }
    }

    fun notifySpeechDone(id: Int, error: Boolean) {
        web?.webView?.evaluateJavascript("window.__nestboxSpeechDone && window.__nestboxSpeechDone($id, $error)", null)
    }

    internal fun granted(p: String) = ContextCompat.checkSelfPermission(this, p) == PackageManager.PERMISSION_GRANTED

    internal fun askPermissions(perms: Array<String>, then: (Map<String, Boolean>) -> Unit) {
        permissionCallback = then
        permissionLauncher.launch(perms)
    }

    /** "Add to my nest": the camera for a photo or video, or the files on the device. */
    fun chooseFiles(callback: ValueCallback<Array<Uri>>, params: FileChooserParams) {
        fileCallback?.onReceiveValue(null)
        fileCallback = callback
        val accept = params.acceptTypes.joinToString(",").lowercase()
        val image = accept.isBlank() || "image" in accept
        val video = "video" in accept
        val camera = (image || video) && packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)
        val go = { cameraOk: Boolean -> launchChooser(params, image, video, camera && cameraOk) }
        // Asking for the camera app while CAMERA is declared but not granted would fail, so ask first.
        if (camera && !granted(Manifest.permission.CAMERA)) {
            askPermissions(arrayOf(Manifest.permission.CAMERA)) { g -> go(g[Manifest.permission.CAMERA] == true) }
        } else go(camera)
    }

    private fun launchChooser(params: FileChooserParams, image: Boolean, video: Boolean, camera: Boolean) {
        captureOutput = null
        try {
            if (camera && params.isCaptureEnabled) {
                // The page asked for the camera straight away (a photo or a video of the work).
                val (i, uri) = WebController.captureIntent(this, video = video && !image)
                captureOutput = uri
                fileLauncher.launch(i)
                return
            }
            val content = params.createIntent().apply {
                if (params.mode == FileChooserParams.MODE_OPEN_MULTIPLE) putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            }
            val extra = mutableListOf<Intent>()
            if (camera) {
                val (i, uri) = WebController.captureIntent(this, video = video && !image)
                captureOutput = uri
                extra += i
            }
            val chooser = Intent.createChooser(content, getString(R.string.choose_file))
            if (extra.isNotEmpty()) chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, extra.toTypedArray())
            fileLauncher.launch(chooser)
        } catch (e: Exception) {
            fileCallback?.onReceiveValue(null); fileCallback = null
            toast(R.string.camera_denied)
        }
    }

    private fun hasContent(uri: Uri): Boolean =
        runCatching { contentResolver.openFileDescriptor(uri, "r")?.use { it.statSize > 0 } ?: false }.getOrDefault(false)

    /** Voice recording (and a camera inside the page): the phone asks the user once. */
    fun grantWebPermissions(request: PermissionRequest) {
        val wanted = request.resources.filter {
            it == PermissionRequest.RESOURCE_AUDIO_CAPTURE || it == PermissionRequest.RESOURCE_VIDEO_CAPTURE
        }
        if (wanted.isEmpty()) { request.deny(); return }
        val needs = wanted.map {
            if (it == PermissionRequest.RESOURCE_AUDIO_CAPTURE) Manifest.permission.RECORD_AUDIO else Manifest.permission.CAMERA
        }
        val missing = needs.filterNot(::granted)
        if (missing.isEmpty()) { request.grant(wanted.toTypedArray()); return }
        askPermissions(missing.toTypedArray()) { g ->
            if (missing.all { g[it] == true }) request.grant(wanted.toTypedArray())
            else { request.deny(); toast(R.string.mic_denied) }
        }
    }

    fun toast(res: Int) = Toast.makeText(this, getString(res), Toast.LENGTH_LONG).show()
    fun toast(text: String) = Toast.makeText(this, text, Toast.LENGTH_LONG).show()
}
