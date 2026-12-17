package com.kaori.dictation

import ai.moonshine.voice.TranscriptEvent
import android.annotation.SuppressLint
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import java.util.concurrent.Executor
import java.util.function.Consumer
import kotlin.concurrent.thread

private const val SAMPLE_RATE = 16000
private const val CHUNK = 512
private const val MAX_SILENCE_NANOS = 30_000_000_000L

/**
 * One dictation, from tapping the mic to the last word. The model takes about half a gigabyte of
 * memory, so it is loaded only for as long as this lasts. Recording starts at once and waits for it.
 */
class DictationSession(
  private val model: SpeechModel,
  private val onText: (text: String, isFinal: Boolean) -> Unit,
  private val onEnd: (error: Throwable?) -> Unit,
) {
  private val lock = Object()
  private val queue = ArrayDeque<ShortArray>()
  private var captureEnded = false
  private var captureError: Throwable? = null

  @Volatile private var lastWordsAt = System.nanoTime()
  @Volatile private var stopped = false
  @Volatile private var aborted = false

  /** [worker] must run one task at a time, so that two models are never loaded together. */
  fun start(worker: Executor) {
    thread(name = "dictation-mic") { capture() }
    worker.execute { transcribe() }
  }

  /** Stops listening. What was already said still arrives. */
  fun stop() {
    stopped = true
  }

  /** Stops listening and drops what was not written yet. */
  fun abort() {
    aborted = true
    stopped = true
  }

  @SuppressLint("MissingPermission") // asked for before a session is started
  private fun capture() {
    var record: AudioRecord? = null
    try {
      val format = AudioFormat.ENCODING_PCM_16BIT
      val min = AudioRecord.getMinBufferSize(SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, format)
      record = AudioRecord(
        MediaRecorder.AudioSource.MIC, SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, format,
        maxOf(min, SAMPLE_RATE), // half a second of slack
      )
      check(record.state == AudioRecord.STATE_INITIALIZED) { "Could not open the microphone" }
      record.startRecording()
      val buffer = ShortArray(CHUNK)
      // Stops by itself in the end, so that a forgotten mic doesn't keep the screen and model on.
      while (!stopped && System.nanoTime() - lastWordsAt < MAX_SILENCE_NANOS) {
        val read = record.read(buffer, 0, CHUNK)
        check(read >= 0) { "Microphone read failed: $read" }
        if (read > 0) {
          synchronized(lock) {
            queue.addLast(buffer.copyOf(read))
            lock.notifyAll()
          }
        }
      }
    } catch (e: Throwable) {
      captureError = e
    } finally {
      runCatching { record?.stop() }
      record?.release()
      synchronized(lock) {
        captureEnded = true
        lock.notifyAll()
      }
    }
  }

  private fun transcribe() {
    var error: Throwable? = null
    try {
      if (!aborted) {
        val transcriber = model.load()
        try {
          transcriber.addListener(
            Consumer { event ->
              when (event) {
                is TranscriptEvent.LineTextChanged ->
                  if (!event.line.isComplete) send(event.line.text, false)
                is TranscriptEvent.LineCompleted -> send(event.line.text, true)
                is TranscriptEvent.Error -> error = event.cause
              }
            },
          )
          val stream = transcriber.createStream()
          check(stream >= 0) { "Could not create a stream: $stream" }
          try {
            transcriber.startStream(stream)
            while (true) {
              val audio = nextAudio() ?: break
              transcriber.addAudioToStream(stream, audio, SAMPLE_RATE)
            }
            if (!aborted) transcriber.stopStream(stream)
          } finally {
            transcriber.freeStream(stream)
          }
        } finally {
          transcriber.close()
        }
      }
    } catch (e: Throwable) {
      error = e
    } finally {
      stopped = true
    }
    onEnd(error ?: captureError)
  }

  private fun send(text: String?, isFinal: Boolean) {
    if (!text.isNullOrBlank()) lastWordsAt = System.nanoTime()
    if (!aborted) onText(text.orEmpty(), isFinal)
  }

  /** All audio since the last call, or null once there is no more to come. */
  private fun nextAudio(): FloatArray? = synchronized(lock) {
    while (queue.isEmpty() && !captureEnded && !aborted) lock.wait()
    if (aborted || queue.isEmpty()) return null
    val audio = FloatArray(queue.sumOf { it.size })
    var at = 0
    for (chunk in queue) for (sample in chunk) audio[at++] = sample / 32768f
    queue.clear()
    audio
  }
}
