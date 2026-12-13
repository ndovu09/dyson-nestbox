// Phone notifications without Google: about every 30 minutes the app asks each school it has notifications turned
// on for "how many new things are there?" (server/routes/appnews.js). The key it uses can do nothing else. The
// notification shows only a number and the school's name – never names, pictures or messages.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
package fr.dysonnestbox.app

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

/** Notification keys per school, in the app's private storage. */
class NewsStore(context: Context) {
    private val prefs = context.getSharedPreferences("news", Context.MODE_PRIVATE)

    fun token(origin: String): String? = prefs.getString("token:$origin", null)
    fun since(origin: String): String? = prefs.getString("since:$origin", null)
    fun origins(): List<String> = prefs.all.keys.filter { it.startsWith("token:") }.map { it.removePrefix("token:") }

    fun enable(origin: String, token: String, since: String) =
        prefs.edit().putString("token:$origin", token).putString("since:$origin", since).apply()

    fun setSince(origin: String, since: String) = prefs.edit().putString("since:$origin", since).apply()

    /** Forgets this school's key and returns it, so the website can also delete it on the server. */
    fun disable(origin: String): String? {
        val t = token(origin)
        prefs.edit().remove("token:$origin").remove("since:$origin").apply()
        return t
    }
}

object News {
    private const val CHANNEL = "school_news"
    private const val WORK = "school_news_check"
    const val EXTRA_ORIGIN = "open_origin"

    fun schedule(context: Context) {
        val req = PeriodicWorkRequestBuilder<NewsWorker>(30, TimeUnit.MINUTES)
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build()
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, req)
    }

    fun stopIfUnused(context: Context) {
        if (NewsStore(context).origins().isEmpty()) WorkManager.getInstance(context).cancelUniqueWork(WORK)
    }

    private fun channel(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = context.getSystemService(NotificationManager::class.java)
        if (nm.getNotificationChannel(CHANNEL) == null) {
            nm.createNotificationChannel(NotificationChannel(CHANNEL, context.getString(R.string.news_channel), NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = context.getString(R.string.news_channel_desc)
            })
        }
    }

    fun show(context: Context, origin: String, schoolName: String, count: Int) {
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        channel(context)
        val open = Intent(context, MainActivity::class.java).putExtra(EXTRA_ORIGIN, origin)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        val pi = PendingIntent.getActivity(context, origin.hashCode(), open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val text = context.resources.getQuantityString(R.plurals.news_count, count, count, schoolName)
        val n = NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_nestbox)
            .setContentTitle(schoolName)
            .setContentText(text)
            .setContentIntent(pi)
            .setAutoCancel(true)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setPublicVersion(NotificationCompat.Builder(context, CHANNEL).setSmallIcon(R.drawable.ic_stat_nestbox)
                .setContentTitle(context.getString(R.string.app_name)).setContentText(context.getString(R.string.news_public)).build())
            .build()
        runCatching { NotificationManagerCompat.from(context).notify(origin.hashCode(), n) }
    }
}

class NewsWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        val store = NewsStore(applicationContext)
        val schools = SchoolStore(applicationContext).all()
        for (origin in store.origins()) {
            val token = store.token(origin) ?: continue
            val since = store.since(origin) ?: ""
            val c = URL("$origin/api/app/news?since=" + URLEncoder.encode(since, "UTF-8")).openConnection() as HttpURLConnection
            try {
                c.connectTimeout = 15_000; c.readTimeout = 15_000; c.instanceFollowRedirects = false
                c.setRequestProperty("Authorization", "NewsKey $token")
                c.setRequestProperty("User-Agent", "DysonNestboxApp/${BuildConfig.VERSION_CODE} (Android)")
                when (c.responseCode) {
                    200 -> {
                        val o = JSONObject(c.inputStream.bufferedReader().use { it.readText() })
                        if (o.optBoolean("quiet")) continue // staff quiet hours: keep counting, tell them later
                        val count = o.optInt("count")
                        if (count > 0) {
                            val name = schools.firstOrNull { it.origin == origin }?.name ?: origin.removePrefix("https://")
                            News.show(applicationContext, origin, name, count)
                        }
                        o.optStringOrNull("now")?.let { store.setSince(origin, it) }
                    }
                    401 -> store.disable(origin) // turned off on the server, or the account has gone
                }
            } catch (_: Exception) {
                // offline or server down: try again next time
            } finally {
                c.disconnect()
            }
        }
        News.stopIfUnused(applicationContext)
        Result.success()
    }
}
