// Runs the website's "Check this device" page inside the real app on an emulator or phone (1.9.0).
// It catches problems that only happen in the app's WebView – like pop-ups without height (1.8.2).
//   ./test-in-emulator.sh                       (starts a local test server with the demo)
//   ./test-in-emulator.sh https://dyson-nestbox.fr   (a server with DEMO_ENABLED=true)
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
package fr.dysonnestbox.app

import android.Manifest
import android.util.Log
import android.webkit.WebView
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.rule.GrantPermissionRule
import org.json.JSONObject
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

@RunWith(AndroidJUnit4::class)
class InAppCheckTest {
    @get:Rule val permissions: GrantPermissionRule = GrantPermissionRule.grant(Manifest.permission.RECORD_AUDIO)

    private val server: String = InstrumentationRegistry.getArguments().getString("server") ?: "http://10.0.2.2:8099"

    /** Runs JavaScript in the page and returns its result (a JSON value as text). */
    private fun js(scenario: ActivityScenario<MainActivity>, code: String): String {
        val latch = CountDownLatch(1)
        var out = "null"
        scenario.onActivity { a ->
            val wv: WebView? = a.web?.webView
            if (wv == null) latch.countDown() else wv.evaluateJavascript(code) { r -> out = r ?: "null"; latch.countDown() }
        }
        latch.await(20, TimeUnit.SECONDS)
        return out
    }

    private fun waitFor(timeoutMs: Long, what: String, check: () -> Boolean) {
        val end = System.currentTimeMillis() + timeoutMs
        while (System.currentTimeMillis() < end) { if (runCatching(check).getOrDefault(false)) return; Thread.sleep(500) }
        fail("Timed out waiting for: $what")
    }

    @Test
    fun theMainThingsWorkInsideTheApp() {
        val ctx = ApplicationProvider.getApplicationContext<android.content.Context>()
        SchoolStore(ctx).save(School(origin = server.trimEnd('/'), name = "Test school"))
        ActivityScenario.launch(MainActivity::class.java).use { sc ->
            waitFor(30_000, "the school page") { js(sc, "document.readyState") == "\"complete\"" && js(sc, "!!document.querySelector('main')") == "true" }
            // Sign in to the demo as a teacher (the demo must be on: DEMO_ENABLED=true).
            js(sc, "location.hash = '#/'")
            waitFor(20_000, "the demo buttons") { js(sc, "document.querySelectorAll('.card button').length > 0 || !!(window.state && state.me)") == "true" }
            js(sc, """(function(){var c=[...document.querySelectorAll('.card')].find(x=>/demo/i.test(x.textContent));var b=c&&c.querySelector('button');if(b)b.click();return !!b;})()""")
            Thread.sleep(3000)
            js(sc, "location.hash = '#/device-check?mic=1'")
            waitFor(60_000, "the device check") { js(sc, "!!(window.__deviceCheck && window.__deviceCheck.done)") == "true" }
            val raw = js(sc, "JSON.stringify(window.__deviceCheck)")
            val result = JSONObject(JSONObject("{\"v\":$raw}").getString("v"))
            val lines = result.getJSONArray("results")
            val report = StringBuilder("Device check in the app (${result.optString("version")}):\n")
            for (i in 0 until lines.length()) {
                val r = lines.getJSONObject(i)
                report.append("  ${r.getString("status").padEnd(4)} ${r.getString("key").padEnd(10)} ${r.optString("detail")}\n")
            }
            Log.i("NestboxCheck", report.toString())
            println(report)
            assertTrue("Something does not work inside the app:\n$report", result.getBoolean("ok"))
        }
    }
}
