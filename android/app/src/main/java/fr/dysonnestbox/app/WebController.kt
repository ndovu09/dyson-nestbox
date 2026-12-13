// The school's Dyson-Nestbox, shown in a WebView, with the phone's camera, microphone, files and downloads
// connected to it. Pages from the school's own address stay in the app; everything else opens in the browser.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
package fr.dysonnestbox.app

import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Environment
import android.provider.MediaStore
import android.webkit.CookieManager
import android.webkit.PermissionRequest
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebChromeClient.FileChooserParams
import android.webkit.WebChromeClient.CustomViewCallback
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.core.content.FileProvider
import java.io.File

class WebController(private val activity: MainActivity, val origin: String) {
    val bridge = NestboxBridge(activity)
    var onLoading: (Boolean) -> Unit = {}
    var onOffline: (Boolean) -> Unit = {}

    @SuppressLint("SetJavaScriptEnabled")
    val webView: WebView = WebView(activity).apply {
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.mediaPlaybackRequiresUserGesture = true
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        settings.allowFileAccess = false
        settings.allowContentAccess = true
        settings.setSupportMultipleWindows(false)
        settings.javaScriptCanOpenWindowsAutomatically = false
        // The website recognises the app by this and offers "Open in the browser" for big-screen pages.
        settings.userAgentString = "${settings.userAgentString} DysonNestboxApp/${BuildConfig.VERSION_CODE}"
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(this, false)
        addJavascriptInterface(bridge, "NestboxApp")
        webViewClient = Client()
        webChromeClient = Chrome()
        setDownloadListener { url, userAgent, contentDisposition, mimeType, _ -> download(url, userAgent, contentDisposition, mimeType) }
    }

    fun isOwn(url: String?): Boolean = url != null && (url == origin || url.startsWith("$origin/") || url.startsWith("$origin#") || url.startsWith("$origin?"))

    fun load(url: String = "$origin/") = webView.loadUrl(if (isOwn(url)) url else "$origin/")

    private inner class Client : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val url = request.url.toString()
            if (isOwn(url)) return false
            if (url.startsWith("dysonnestbox://")) { activity.handleConnectLink(url); return true }
            if (url.startsWith("webcal:")) { activity.openCalendarFeed(url); return true }
            if (url.startsWith("mailto:") || url.startsWith("tel:")) {
                runCatching { activity.startActivity(Intent(Intent.ACTION_VIEW, request.url)) }
                return true
            }
            activity.openInBrowser(url) // another website: never inside the app
            return true
        }

        override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
            bridge.pageOrigin = if (isOwn(url)) origin else null
            onLoading(true)
        }

        override fun onPageFinished(view: WebView, url: String?) {
            onLoading(false)
            CookieManager.getInstance().flush()
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame) onOffline(true)
        }
    }

    private inner class Chrome : WebChromeClient() {
        // Photos, videos and files for "Add to my nest".
        override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
            activity.chooseFiles(callback, params)
            return true
        }

        // Voice recording (and the camera inside a page) – asked from the user the first time.
        override fun onPermissionRequest(request: PermissionRequest) {
            if (!isOwn(request.origin.toString().trimEnd('/'))) { request.deny(); return }
            activity.grantWebPermissions(request)
        }

        // Full-screen video: the page hands over its video view, which the app shows over everything.
        override fun onShowCustomView(view: android.view.View, callback: CustomViewCallback) {
            activity.enterFullscreen(view, callback)
        }

        override fun onHideCustomView() {
            activity.leaveFullscreen(fromPage = true)
        }

        override fun onProgressChanged(view: WebView, newProgress: Int) {
            onLoading(newProgress < 100)
        }
    }

    /** Hatch packs, files and exports: saved to Downloads with the user's own sign-in. */
    private fun download(url: String, userAgent: String, contentDisposition: String?, mimeType: String?) {
        if (!isOwn(url)) { activity.openInBrowser(url); return }
        val name = URLUtil.guessFileName(url, contentDisposition, mimeType)
        val req = DownloadManager.Request(Uri.parse(url))
            .setTitle(name)
            .setMimeType(mimeType)
            .addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url) ?: "")
            .addRequestHeader("User-Agent", userAgent)
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
        (activity.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager).enqueue(req)
        Toast.makeText(activity, activity.getString(R.string.download_started, name), Toast.LENGTH_SHORT).show()
    }

    fun destroy() {
        webView.stopLoading()
        webView.removeJavascriptInterface("NestboxApp")
        webView.destroy()
    }

    companion object {
        /** A private file the camera app writes a new photo or video into. */
        fun captureUri(context: Context, video: Boolean): Uri {
            val dir = File(context.cacheDir, "captures").apply { mkdirs() }
            val f = File.createTempFile(if (video) "video" else "photo", if (video) ".mp4" else ".jpg", dir)
            return FileProvider.getUriForFile(context, "${context.packageName}.files", f)
        }

        fun captureIntent(context: Context, video: Boolean): Pair<Intent, Uri> {
            val uri = captureUri(context, video)
            val i = Intent(if (video) MediaStore.ACTION_VIDEO_CAPTURE else MediaStore.ACTION_IMAGE_CAPTURE)
                .putExtra(MediaStore.EXTRA_OUTPUT, uri)
                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
            return i to uri
        }
    }
}
