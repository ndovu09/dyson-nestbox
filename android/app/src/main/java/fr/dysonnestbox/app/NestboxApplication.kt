// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
package fr.dysonnestbox.app

import android.app.Application
import android.content.Context
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale

class NestboxApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        Speech.init(this) // start the device voices early, so read-aloud is ready when the first page opens
    }
}

/** Android's text-to-speech, used for "Read it to me" and the spelling games. Runs on the device only. */
object Speech {
    private var tts: TextToSpeech? = null
    @Volatile private var ready = false
    private val callbacks = HashMap<String, (Int, Boolean) -> Unit>()

    fun init(context: Context) {
        if (tts != null) return
        tts = TextToSpeech(context.applicationContext) { status ->
            ready = status == TextToSpeech.SUCCESS
            tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String) {}
                override fun onDone(utteranceId: String) = finish(utteranceId, false)
                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String) = finish(utteranceId, true)
                override fun onStop(utteranceId: String, interrupted: Boolean) = finish(utteranceId, false)
            })
        }
    }

    private fun finish(utteranceId: String, error: Boolean) {
        val cb = synchronized(callbacks) { callbacks.remove(utteranceId) } ?: return
        cb(utteranceId.toIntOrNull() ?: return, error)
    }

    private fun locale(tag: String): Locale = when (tag.lowercase().take(2)) {
        "en" -> if (tag.length > 2) Locale.forLanguageTag(tag) else Locale.UK
        "fr" -> Locale.FRANCE
        "de" -> Locale.GERMANY
        "lb" -> Locale.forLanguageTag("lb-LU")
        "pt" -> Locale.forLanguageTag("pt-PT")
        else -> Locale.forLanguageTag(tag)
    }

    /** The languages of the website that have a voice on this device. Luxembourgish often has none. */
    fun availableLanguages(): List<String> {
        val t = tts ?: return emptyList()
        if (!ready) return emptyList()
        return listOf("en-GB", "fr-FR", "de-DE", "lb-LU", "pt-PT").filter {
            t.isLanguageAvailable(locale(it)) >= TextToSpeech.LANG_AVAILABLE
        }
    }

    fun speak(text: String, lang: String, rate: Float, id: Int, done: (Int, Boolean) -> Unit): Boolean {
        val t = tts ?: return false
        if (!ready) return false
        if (t.setLanguage(locale(lang)) < TextToSpeech.LANG_AVAILABLE) return false
        t.setSpeechRate(rate.coerceIn(0.5f, 1.5f))
        synchronized(callbacks) { callbacks[id.toString()] = done }
        return t.speak(text, TextToSpeech.QUEUE_ADD, null, id.toString()) == TextToSpeech.SUCCESS
    }

    fun stop() {
        tts?.stop()
    }
}
