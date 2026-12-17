package com.kaori.dictation

import ai.moonshine.voice.AssetDownloader
import ai.moonshine.voice.JNI
import ai.moonshine.voice.ModelCache
import ai.moonshine.voice.ModelSpec
import ai.moonshine.voice.Transcriber
import ai.moonshine.voice.TranscriberOption
import android.content.Context
import java.io.File

private const val ARCH = JNI.MOONSHINE_MODEL_ARCH_SMALL_STREAMING
private const val DOWNLOAD_BYTES = 142_000_000.0

/** Moonshine's small English streaming model, and the files it needs on the phone. */
class SpeechModel(private val context: Context) {
  private val spec = ModelSpec.stt("en", ARCH, false)
  private val directory: File get() = ModelCache.directoryFor(context, spec, null)

  val isDownloaded: Boolean get() = AssetDownloader().isModelPresent(directory, spec)

  /** Blocks. A download that was cut off goes on where it stopped. */
  fun download(onProgress: (Double) -> Unit) {
    val target = directory
    AssetDownloader().ensureModelPresent(target, spec) { _, _, _, _, _ ->
      val bytes = target.walk().filter(File::isFile).sumOf(File::length)
      onProgress((bytes / DOWNLOAD_BYTES).coerceAtMost(1.0))
    }
  }

  fun delete() {
    directory.deleteRecursively()
  }

  /**
   * Tuned on a Galaxy A54. The pause that ends a line is longer than the library's default, so a
   * sentence survives a pause for thought; longer still makes every update slow. A longer look-behind
   * repeats words between lines. Updates come as often as the model manages.
   */
  fun load(): Transcriber {
    val options = mapOf(
      "return_audio_data" to "false", // otherwise every update copies all the audio so far
      "vad_threshold" to "0.3",
      "vad_window_duration" to "1.0",
      "vad_look_behind_sample_count" to "8192",
      "transcription_interval" to "0.2",
    )
    val transcriber = Transcriber(options.map { (name, value) -> TranscriberOption(name, value) })
    transcriber.loadFromFiles(directory.absolutePath, ARCH)
    transcriber.updateInterval = 0.2
    return transcriber
  }
}
