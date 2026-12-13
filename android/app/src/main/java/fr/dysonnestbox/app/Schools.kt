// Saved schools (servers) and their branding. Nothing here leaves the device.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
package fr.dysonnestbox.app

import android.content.Context
import android.content.RestrictionsManager
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject

/** One Dyson-Nestbox installation the user has connected to, with the school's own branding. */
data class School(
    val origin: String,            // https://nestbox.myschool.lu – scheme and host only
    val name: String,              // school name, from the server
    val operator: String? = null,  // "Run by …", from the server
    val logoUrl: String? = null,   // absolute URL of the school's logo (PNG), or null for the Dyson-Nestbox logo
    val primary: String? = null,   // theme colours chosen by the school (#RRGGBB)
    val background: String? = null,
    val accent: String? = null,
    val privacyUrl: String? = null,
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("origin", origin); put("name", name)
        operator?.let { put("operator", it) }; logoUrl?.let { put("logoUrl", it) }
        primary?.let { put("primary", it) }; background?.let { put("background", it) }; accent?.let { put("accent", it) }
        privacyUrl?.let { put("privacyUrl", it) }
    }

    companion object {
        fun fromJson(o: JSONObject) = School(
            origin = o.getString("origin"), name = o.optString("name", o.getString("origin")),
            operator = o.optStringOrNull("operator"), logoUrl = o.optStringOrNull("logoUrl"),
            primary = o.optStringOrNull("primary"), background = o.optStringOrNull("background"),
            accent = o.optStringOrNull("accent"), privacyUrl = o.optStringOrNull("privacyUrl"),
        )
    }
}

internal fun JSONObject.optStringOrNull(key: String): String? =
    if (has(key) && !isNull(key)) optString(key).takeIf { it.isNotBlank() } else null

/**
 * Turns what someone typed or scanned into a server origin, or null if it can't be one.
 * "nestbox.myschool.lu", "https://nestbox.myschool.lu/#/c/abc" → "https://nestbox.myschool.lu".
 * Only HTTPS is accepted: pupils' work never travels unencrypted.
 */
fun normaliseServer(input: String): String? {
    var s = input.trim()
    if (s.isEmpty()) return null
    if (s.startsWith("dysonnestbox://", ignoreCase = true)) s = Uri.parse(s).getQueryParameter("server") ?: return null
    if (!s.contains("://")) s = "https://$s"
    val uri = runCatching { Uri.parse(s) }.getOrNull() ?: return null
    if (!uri.scheme.equals("https", ignoreCase = true)) return null
    val host = uri.host?.lowercase() ?: return null
    if (host.isBlank() || host.contains(' ')) return null
    val port = if (uri.port in 1..65535 && uri.port != 443) ":${uri.port}" else ""
    return "https://$host$port"
}

/** Settings a school's device management can push (Android Enterprise managed configuration). */
data class Managed(val serverUrl: String?, val lockServer: Boolean, val sharedTablet: Boolean)

fun readManaged(context: Context): Managed {
    val rm = context.getSystemService(Context.RESTRICTIONS_SERVICE) as? RestrictionsManager
    val b = rm?.applicationRestrictions
    return Managed(
        serverUrl = b?.getString("server_url")?.let(::normaliseServer),
        lockServer = b?.getBoolean("lock_server", false) ?: false,
        sharedTablet = b?.getBoolean("shared_tablet", false) ?: false,
    )
}

/** The list of schools, and which one is open, kept in the app's private storage. */
class SchoolStore(context: Context) {
    private val prefs = context.getSharedPreferences("schools", Context.MODE_PRIVATE)

    fun all(): List<School> {
        val raw = prefs.getString("list", null) ?: return emptyList()
        return runCatching {
            val a = JSONArray(raw)
            (0 until a.length()).map { School.fromJson(a.getJSONObject(it)) }
        }.getOrDefault(emptyList())
    }

    fun current(): School? {
        val origin = prefs.getString("current", null) ?: return null
        return all().firstOrNull { it.origin == origin }
    }

    /** Adds the school, or updates its name and branding if it is already saved, and opens it. */
    fun save(school: School, open: Boolean = true) {
        val list = all().filterNot { it.origin == school.origin } + school
        val a = JSONArray().apply { list.sortedBy { it.name.lowercase() }.forEach { put(it.toJson()) } }
        val edit = prefs.edit().putString("list", a.toString())
        if (open) edit.putString("current", school.origin)
        edit.apply()
    }

    fun open(origin: String) = prefs.edit().putString("current", origin).apply()

    fun remove(origin: String) {
        val list = all().filterNot { it.origin == origin }
        val a = JSONArray().apply { list.forEach { put(it.toJson()) } }
        val edit = prefs.edit().putString("list", a.toString())
        if (prefs.getString("current", null) == origin) edit.remove("current")
        edit.apply()
    }
}
