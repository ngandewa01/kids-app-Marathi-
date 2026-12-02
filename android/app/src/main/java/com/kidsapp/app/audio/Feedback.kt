package com.kidsapp.app.audio

import android.content.Context
import android.media.AudioManager
import android.media.ToneGenerator
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import com.kidsapp.core.Item
import java.util.Locale

private const val PAUSE_MS = 450L

/**
 * Sounds and spoken words. Every call checks the parent's sound/voice switch first.
 *
 * Speech uses the device's voice for this app's language. If the device has no voice for
 * that language, speech stays silent rather than reading Indic text in the wrong voice.
 */
class Feedback(context: Context, languageTag: String) {

    private val tone: ToneGenerator? = try {
        ToneGenerator(AudioManager.STREAM_MUSIC, 70)
    } catch (e: RuntimeException) {
        null
    }

    private var speechReady = false

    // The init callback runs later on the main thread, after this property is assigned.
    private val tts: TextToSpeech = TextToSpeech(context.applicationContext) { status ->
        if (status == TextToSpeech.SUCCESS) {
            val result = tts.setLanguage(Locale.forLanguageTag(languageTag))
            speechReady = result != TextToSpeech.LANG_MISSING_DATA &&
                result != TextToSpeech.LANG_NOT_SUPPORTED
        }
    }

    fun say(text: String, enabled: Boolean) {
        if (enabled && speechReady && text.isNotBlank()) {
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "kids-word")
        }
    }

    /**
     * Says a letter, pauses briefly, then says its word ("अ ... अननस"), so the two don't run together.
     * Plain items (numbers, colors, animals) just say their name.
     */
    fun sayItem(item: Item, enabled: Boolean) {
        if (!enabled || !speechReady) return
        val symbol = item.symbol
        if (!symbol.isNullOrEmpty() && item.hasPicture) {
            tts.speak(symbol, TextToSpeech.QUEUE_FLUSH, null, "kids-letter")
            tts.playSilentUtterance(PAUSE_MS, TextToSpeech.QUEUE_ADD, "kids-pause")
            tts.speak(item.name, TextToSpeech.QUEUE_ADD, null, "kids-word")
        } else {
            say(item.name, enabled)
        }
    }

    /** A soft pop when something is tapped. */
    fun pop(enabled: Boolean) = play(enabled, ToneGenerator.TONE_PROP_BEEP)

    /** A happy chime for a correct answer. */
    fun cheer(enabled: Boolean) = play(enabled, ToneGenerator.TONE_PROP_ACK)

    /** A gentle low tone for a wrong answer. It never sounds like a buzzer. */
    fun oops(enabled: Boolean) = play(enabled, ToneGenerator.TONE_PROP_NACK)

    /** A rising run of tones for a correct answer. */
    fun jingle(enabled: Boolean) = playSequence(
        enabled,
        listOf(ToneGenerator.TONE_DTMF_1, ToneGenerator.TONE_DTMF_5, ToneGenerator.TONE_DTMF_9, ToneGenerator.TONE_DTMF_D),
        gapMs = 130L,
    )

    /** A longer celebration when a quiz is finished. */
    fun fanfare(enabled: Boolean) = playSequence(
        enabled,
        listOf(
            ToneGenerator.TONE_DTMF_5, ToneGenerator.TONE_DTMF_5, ToneGenerator.TONE_DTMF_5,
            ToneGenerator.TONE_DTMF_9, ToneGenerator.TONE_DTMF_D,
        ),
        gapMs = 170L,
    )

    private fun play(enabled: Boolean, tone: Int) {
        if (enabled) this.tone?.startTone(tone, 120)
    }

    private fun playSequence(enabled: Boolean, tones: List<Int>, gapMs: Long) {
        if (!enabled) return
        tones.forEachIndexed { i, t ->
            handler.postDelayed({ this.tone?.startTone(t, 110) }, i * gapMs)
        }
    }

    private val handler = Handler(Looper.getMainLooper())

    fun release() {
        handler.removeCallbacksAndMessages(null)
        tone?.release()
        tts.stop()
        tts.shutdown()
    }
}
