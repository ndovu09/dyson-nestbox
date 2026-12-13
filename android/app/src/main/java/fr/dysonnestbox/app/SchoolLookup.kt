// Asks a server whether it is a Dyson-Nestbox, and fetches the school's name, logo and colours.
// Only two public addresses are read; no account or personal data is involved.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
package fr.dysonnestbox.app

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

sealed class Lookup {
    data class Found(val school: School) : Lookup()
    /** The address answered, but it is not a Dyson-Nestbox. */
    data object NotNestbox : Lookup()
    /** The server needs a newer app. */
    data object TooOld : Lookup()
    /** No answer (offline, wrong address, certificate problem). */
    data class Unreachable(val reason: String) : Lookup()
}

private fun getJson(url: String): JSONObject {
    val c = URL(url).openConnection() as HttpURLConnection
    try {
        c.connectTimeout = 10_000
        c.readTimeout = 10_000
        c.instanceFollowRedirects = false // a Dyson-Nestbox answers directly; never follow a redirect elsewhere
        c.setRequestProperty("Accept", "application/json")
        c.setRequestProperty("User-Agent", "DysonNestboxApp/${BuildConfig.VERSION_CODE} (Android)")
        if (c.responseCode != 200) throw IllegalStateException("HTTP ${c.responseCode}")
        val body = c.inputStream.bufferedReader().use { it.readText() }
        if (body.length > 200_000) throw IllegalStateException("too large")
        return JSONObject(body)
    } finally {
        c.disconnect()
    }
}

private fun absolute(origin: String, path: String?): String? = when {
    path.isNullOrBlank() -> null
    path.startsWith("https://") -> path
    path.startsWith("/") -> origin + path
    else -> null
}

private fun colour(o: JSONObject?, key: String): String? =
    o?.optStringOrNull(key)?.takeIf { Regex("^#[0-9a-fA-F]{6}$").matches(it) }

suspend fun lookUpSchool(origin: String): Lookup = withContext(Dispatchers.IO) {
    val wk = try {
        getJson("$origin/.well-known/dyson-nestbox.json")
    } catch (e: org.json.JSONException) {
        return@withContext Lookup.NotNestbox
    } catch (e: Exception) {
        return@withContext if (e.message?.startsWith("HTTP 404") == true) Lookup.NotNestbox else Lookup.Unreachable(e.message ?: e.javaClass.simpleName)
    }
    if (wk.optString("app") !in setOf("Dyson Nestbox", "Dyson-Nestbox")) return@withContext Lookup.NotNestbox
    if (wk.optInt("minAppVersion", 1) > BuildConfig.API_VERSION) return@withContext Lookup.TooOld

    // The school this address belongs to (one server can host several schools, each on its own address).
    val pub = runCatching { getJson("$origin/api/public/school").optJSONObject("school") }.getOrNull()
    val first = wk.optJSONArray("schools")?.optJSONObject(0)
    val s = pub ?: first
    val theme = s?.optJSONObject("theme")
    val name = s?.optStringOrNull("name") ?: first?.optStringOrNull("name") ?: origin.removePrefix("https://")
    Lookup.Found(
        School(
            origin = origin,
            name = name,
            operator = s?.optStringOrNull("operator"),
            logoUrl = absolute(origin, s?.optStringOrNull("logoUrl")),
            primary = colour(theme, "primary"),
            background = colour(theme, "background"),
            accent = colour(theme, "accent"),
            privacyUrl = s?.optStringOrNull("privacyUrl") ?: "$origin/#/privacy",
        )
    )
}
