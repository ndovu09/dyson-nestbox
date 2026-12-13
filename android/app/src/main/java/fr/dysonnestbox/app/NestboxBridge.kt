// What the Dyson-Nestbox website may ask the app to do (window.NestboxApp in the page). Every call is checked
// against the school that is open, so a page from anywhere else gets nothing.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
package fr.dysonnestbox.app

import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject

class NestboxBridge(private val activity: MainActivity) {
    private val main = Handler(Looper.getMainLooper())

    /** Origin of the page now showing; set by the WebView client on every page load. */
    @Volatile var pageOrigin: String? = null

    private fun trusted(): Boolean = pageOrigin != null && pageOrigin == activity.currentOrigin()

    @JavascriptInterface
    fun appVersion(): Int = BuildConfig.VERSION_CODE

    /** "Open in the browser": pages that work better on a computer, and links to other websites. */
    @JavascriptInterface
    fun openExternal(url: String) {
        if (!trusted() || !url.startsWith("https://")) return
        main.post { activity.openInBrowser(url) }
    }

    @JavascriptInterface
    fun scanQr() {
        if (trusted()) main.post { activity.startQrScan() }
    }

    @JavascriptInterface
    fun switchSchool() {
        if (trusted()) main.post { activity.showSchools() }
    }

    // ---- Capture now, add later (app 1.3.0, website 1.15.0; see Capture.kt) ---------------------------------
    /** The website says who is signed in (a number, or "" after signing out), so captures go to the right person. */
    @JavascriptInterface
    fun setUser(id: String) {
        val o = activity.currentOrigin() ?: return
        if (!trusted() || id.length > 20 || (id.isNotEmpty() && !id.all { it.isDigit() })) return
        activity.captures.setUser(o, id.ifEmpty { null })
        if (id.isNotEmpty()) main.post { activity.uploadCaptures() }
    }

    @JavascriptInterface
    fun openCapture() {
        if (trusted()) main.post { activity.openCapture() }
    }

    @JavascriptInterface
    fun capturesWaiting(): Int {
        val o = activity.currentOrigin() ?: return 0
        return if (trusted()) activity.captures.forOrigin(o).size else 0
    }

    // ---- Phone notifications (see News.kt) -------------------------------------------------------------
    /** False on shared classroom tablets: notifications belong to one person's phone. */
    @JavascriptInterface
    fun notificationsAvailable(): Boolean = trusted() && !activity.managed.sharedTablet

    @JavascriptInterface
    fun notificationsEnabled(): Boolean {
        val o = activity.currentOrigin() ?: return false
        return trusted() && NewsStore(activity).token(o) != null
    }

    @JavascriptInterface
    fun enableNotifications(token: String, since: String) {
        val o = activity.currentOrigin() ?: return
        if (!trusted() || activity.managed.sharedTablet || token.length < 20) return
        NewsStore(activity).enable(o, token, since)
        main.post { activity.askNotificationPermission(); News.schedule(activity) }
    }

    /** Turns notifications off for this school and returns the key, so the website can delete it on the server. */
    @JavascriptInterface
    fun disableNotifications(): String {
        val o = activity.currentOrigin() ?: return ""
        if (!trusted()) return ""
        val t = NewsStore(activity).disable(o) ?: ""
        News.stopIfUnused(activity)
        return t
    }

    /** Called just before someone signs out: their phone stops getting notifications. */
    @JavascriptInterface
    fun signedOut(): String = disableNotifications()

    // ---- Read-aloud with Android's own voices (see web/js/app-speech.js) ------------------------------
    @JavascriptInterface
    fun voices(): String {
        if (!trusted()) return "[]"
        val a = JSONArray()
        Speech.availableLanguages().forEach { tag -> a.put(JSONObject().put("name", "Android $tag").put("lang", tag)) }
        return a.toString()
    }

    @JavascriptInterface
    fun speak(text: String, lang: String, rate: Double, id: Int): Boolean {
        if (!trusted() || text.length > 4000) return false
        return Speech.speak(text, lang, rate.toFloat(), id) { doneId, error ->
            main.post { activity.notifySpeechDone(doneId, error) }
        }
    }

    @JavascriptInterface
    fun stopSpeaking() {
        if (trusted()) Speech.stop()
    }

    // ---- Calendar and printing (app 1.2.0, website 1.8.1) -----------------------------------------------
    /**
     * "Add to my calendar": opens the phone's calendar app with the event filled in. The person saves it
     * there themselves; the app needs no calendar permission and reads nothing from the calendar.
     * JSON: { title, place, details, start, end (ms since 1970, UTC), allDay }
     */
    @JavascriptInterface
    fun addToCalendar(json: String): Boolean {
        if (!trusted() || json.length > 20000) return false
        val e = runCatching { JSONObject(json) }.getOrNull() ?: return false
        main.post { activity.addToCalendar(e) }
        return true
    }

    /** Print a page of the open school (the printable journal), or save it as a PDF. Same sign-in. */
    @JavascriptInterface
    fun printPage(path: String, title: String): Boolean {
        if (!trusted() || !path.startsWith("/") || path.startsWith("//")) return false
        main.post { activity.printPage(path, title.take(120)) }
        return true
    }
}
