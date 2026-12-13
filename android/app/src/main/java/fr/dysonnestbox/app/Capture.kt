// "Capture now, add later" (app 1.3.0, website 1.15.0): photos and voice recordings taken in the app with no
// connection at all – on a school trip, in the playground, on weak Wi-Fi. They wait in the app's private storage
// (never in the phone's gallery, never backed up) and are uploaded as soon as the phone is online and the same
// person is signed in. Then, on the website (📷 Captured on this phone), they choose the child and add them to
// the nest. The phone never holds names or class lists: only the pictures and sounds, and only until uploaded.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
package fr.dysonnestbox.app

import android.content.Context
import android.media.MediaRecorder
import android.os.Build
import android.webkit.CookieManager
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.activity.compose.BackHandler
import coil.compose.AsyncImage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.DateFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

/** One photo or recording waiting to be uploaded. */
data class Captured(val id: String, val origin: String, val userId: String, val kind: String, val file: String, val createdAt: Long, val error: String? = null) {
    fun toJson(): JSONObject = JSONObject().put("id", id).put("origin", origin).put("userId", userId).put("kind", kind)
        .put("file", file).put("createdAt", createdAt).put("error", error ?: JSONObject.NULL)

    companion object {
        fun fromJson(o: JSONObject) = Captured(o.getString("id"), o.getString("origin"), o.getString("userId"), o.getString("kind"),
            o.getString("file"), o.getLong("createdAt"), o.optStringOrNull("error"))
    }
}

class CaptureStore(context: Context) {
    /** Private to the app; excluded from backups by data_extraction_rules.xml. */
    val dir: File = File(context.filesDir, "capture").apply { mkdirs() }
    private val prefs = context.getSharedPreferences("capture", Context.MODE_PRIVATE)

    /** Who is signed in at this school, as the website last told us (only a number, never a name). */
    fun userFor(origin: String): String? = prefs.getString("user:$origin", null)
    fun setUser(origin: String, id: String?) {
        prefs.edit().apply { if (id.isNullOrBlank()) remove("user:$origin") else putString("user:$origin", id) }.apply()
    }

    fun all(): List<Captured> = (dir.listFiles { f -> f.name.endsWith(".json") } ?: emptyArray())
        .mapNotNull { runCatching { Captured.fromJson(JSONObject(it.readText())) }.getOrNull() }
        .filter { File(dir, it.file).exists() }
        .sortedBy { it.createdAt }

    fun forOrigin(origin: String) = all().filter { it.origin == origin }

    /** capture-20261204-101500-ab12.jpg: the "capture-" start tells the server it came from here. */
    fun newFile(ext: String): File {
        val stamp = SimpleDateFormat("yyyyMMdd-HHmmss", Locale.ROOT).format(Date())
        return File(dir, "capture-$stamp-${UUID.randomUUID().toString().take(4)}.$ext")
    }

    fun add(origin: String, userId: String, kind: String, file: File): Captured {
        val c = Captured(UUID.randomUUID().toString(), origin, userId, kind, file.name, System.currentTimeMillis())
        File(dir, "${c.id}.json").writeText(c.toJson().toString())
        return c
    }

    fun setError(c: Captured, error: String) = File(dir, "${c.id}.json").writeText(c.copy(error = error).toJson().toString())

    fun remove(c: Captured) {
        File(dir, c.file).delete()
        File(dir, "${c.id}.json").delete()
    }
}

/** Voice recordings in AAC (.m4a), up to 5 minutes. */
class VoiceRecorder(private val context: Context) {
    private var rec: MediaRecorder? = null
    var file: File? = null
        private set

    fun start(out: File) {
        val r = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) MediaRecorder(context) else @Suppress("DEPRECATION") MediaRecorder()
        r.setAudioSource(MediaRecorder.AudioSource.MIC)
        r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
        r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
        r.setAudioEncodingBitRate(64_000)
        r.setAudioSamplingRate(44_100)
        r.setMaxDuration(5 * 60 * 1000)
        r.setOutputFile(out.path)
        r.prepare()
        r.start()
        rec = r
        file = out
    }

    /** Returns the finished file, or null if nothing usable was recorded. */
    fun stop(): File? {
        val r = rec ?: return null
        rec = null
        val ok = runCatching { r.stop() }.isSuccess
        r.release()
        val f = file
        file = null
        return if (ok && f != null && f.length() > 0) f else { f?.delete(); null }
    }
}

object CaptureUpload {
    private fun open(url: String, cookie: String, method: String): HttpURLConnection =
        (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 15_000
            readTimeout = 120_000
            instanceFollowRedirects = false
            setRequestProperty("Cookie", cookie)
            setRequestProperty("X-Nestbox", "1")
            setRequestProperty("User-Agent", "DysonNestboxApp/${BuildConfig.VERSION_CODE} (Android)")
        }

    /** Uploads what is waiting for the person signed in now. Returns how many arrived. */
    suspend fun run(store: CaptureStore, origin: String): Int = withContext(Dispatchers.IO) {
        val items = store.forOrigin(origin).filter { it.error == null }
        if (items.isEmpty()) return@withContext 0
        val cookie = CookieManager.getInstance().getCookie(origin) ?: return@withContext 0
        // Only for the same person who captured it: on a shared tablet, another pupil's photos wait for them.
        val me = runCatching {
            val c = open("$origin/api/me", cookie, "GET")
            try { if (c.responseCode == 200) JSONObject(c.inputStream.bufferedReader().use { it.readText() }) else null } finally { c.disconnect() }
        }.getOrNull() ?: return@withContext 0
        val uid = me.optJSONObject("user")?.optLong("id", 0L)?.takeIf { it > 0 }?.toString() ?: return@withContext 0
        var sent = 0
        for (item in items) {
            if (item.userId != uid) continue
            val f = File(store.dir, item.file)
            val purpose = if (item.kind == "photo") "post_photo" else "post_audio"
            val c = open("$origin/api/files?purpose=$purpose&name=${URLEncoder.encode(item.file, "UTF-8")}", cookie, "POST")
            try {
                c.doOutput = true
                c.setRequestProperty("Content-Type", "application/octet-stream")
                c.setFixedLengthStreamingMode(f.length())
                c.outputStream.use { out -> f.inputStream().use { it.copyTo(out) } }
                val code = c.responseCode
                when {
                    code == 200 -> { store.remove(item); sent++ }
                    code == 401 || code == 429 || code >= 500 -> break // try again later
                    else -> {
                        // For example consent_voice: the family has not agreed to recordings. Kept so the person can see why.
                        val err = runCatching { JSONObject(c.errorStream.bufferedReader().use { it.readText() }).optString("error") }.getOrNull()
                        store.setError(item, err?.takeIf { it.isNotBlank() } ?: "HTTP $code")
                    }
                }
            } catch (e: Exception) {
                break // offline again
            } finally {
                c.disconnect()
            }
        }
        sent
    }
}

// ---- The screen ---------------------------------------------------------------------------------------
@Composable
fun CaptureScreen(a: MainActivity) {
    BackHandler { a.closeCapture() }
    val school = a.school
    val bar = hex(school?.primary, Wood)
    val signedIn = school != null && a.captures.userFor(school.origin) != null
    Surface(color = Cream, modifier = Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize()) {
            Surface(color = bar) {
                Row(Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 8.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(stringResource(R.string.capture_title), color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f).padding(start = 8.dp))
                    TextButton(onClick = { a.closeCapture() }) { Text(stringResource(R.string.close), color = Color.White) }
                }
            }
            Column(Modifier.weight(1f).fillMaxWidth().padding(16.dp).navigationBarsPadding(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(stringResource(R.string.capture_intro), color = Ink)
                if (!signedIn) {
                    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFFF1C9))) { Text(stringResource(R.string.capture_sign_in_first), Modifier.padding(12.dp), color = Ink) }
                } else {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(onClick = { a.takeCapturePhoto() }, enabled = !a.recording, colors = ButtonDefaults.buttonColors(containerColor = Wood), modifier = Modifier.weight(1f)) {
                            Text("📷 " + stringResource(R.string.capture_photo))
                        }
                        if (a.recording) {
                            var secs by remember { mutableLongStateOf(0L) }
                            LaunchedEffect(Unit) { while (true) { delay(1000); secs++ } }
                            Button(onClick = { a.stopCaptureRecording() }, colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFB3261E)), modifier = Modifier.weight(1f)) {
                                Text("⏹ " + stringResource(R.string.capture_stop) + " %d:%02d".format(secs / 60, secs % 60))
                            }
                        } else {
                            OutlinedButton(onClick = { a.startCaptureRecording() }, modifier = Modifier.weight(1f)) { Text("🎙 " + stringResource(R.string.capture_record)) }
                        }
                    }
                }
                val list = a.captureList.filter { it.origin == school?.origin }
                if (list.isNotEmpty()) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(stringResource(R.string.capture_waiting, list.size), fontWeight = FontWeight.Bold, color = Ink, modifier = Modifier.weight(1f))
                        TextButton(onClick = { a.uploadCaptures(manual = true) }) { Text(stringResource(R.string.capture_send_now)) }
                    }
                }
                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.weight(1f)) {
                    items(list, key = { it.id }) { c ->
                        Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
                            Row(Modifier.padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                if (c.kind == "photo") {
                                    AsyncImage(model = File(a.captures.dir, c.file), contentDescription = null, contentScale = ContentScale.Crop,
                                        modifier = Modifier.size(64.dp).clip(RoundedCornerShape(8.dp)))
                                } else {
                                    Box(Modifier.size(64.dp).clip(RoundedCornerShape(8.dp)).background(Cream), contentAlignment = Alignment.Center) { Text("🎙", style = MaterialTheme.typography.headlineMedium) }
                                }
                                Spacer(Modifier.size(10.dp))
                                Column(Modifier.weight(1f)) {
                                    Text(DateFormat.getDateTimeInstance(DateFormat.SHORT, DateFormat.SHORT).format(Date(c.createdAt)), color = Ink)
                                    Text(
                                        when {
                                            c.error == "consent_voice" -> stringResource(R.string.capture_err_voice)
                                            c.error != null -> stringResource(R.string.capture_err_other, c.error)
                                            else -> stringResource(R.string.capture_status_waiting)
                                        },
                                        style = MaterialTheme.typography.bodySmall, color = if (c.error != null) Color(0xFFB3261E) else Ink,
                                    )
                                }
                                IconButton(onClick = { a.deleteCapture(c) }) { Icon(Icons.Filled.Delete, contentDescription = stringResource(R.string.capture_delete)) }
                            }
                        }
                    }
                }
                Text(stringResource(R.string.capture_after), style = MaterialTheme.typography.bodySmall, color = Ink)
            }
        }
    }
}
