package com.kaori.dictation

import android.view.WindowManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.Executors

class DictationModule : Module() {
  private val worker = Executors.newSingleThreadExecutor()
  private val downloads = Executors.newSingleThreadExecutor()

  private val model by lazy {
    SpeechModel(appContext.reactContext ?: throw Exceptions.ReactContextLost())
  }

  @Volatile private var current: DictationSession? = null
  @Volatile private var isDownloading = false

  override fun definition() = ModuleDefinition {
    Name("KaoriDictation")

    Events("transcript", "end", "downloadProgress", "downloadEnd")

    Function("isModelDownloaded") { model.isDownloaded }

    Function("isDownloading") { isDownloading }

    Function("downloadModel") {
      if (!isDownloading) {
        isDownloading = true
        downloads.execute {
          val error = runCatching {
            model.download { sendEvent("downloadProgress", mapOf("progress" to it)) }
          }.exceptionOrNull()
          isDownloading = false
          sendEvent("downloadEnd", mapOf("error" to error?.toString()))
        }
      }
    }

    AsyncFunction("deleteModel") {
      current?.abort()
      // On the worker, so a dictation that is still finishing doesn't lose its files.
      worker.submit { model.delete() }.get()
    }

    // `id` comes back with every event, so that late ones of an earlier session can be told apart.
    Function("start") { id: Int ->
      current?.abort()
      lateinit var session: DictationSession
      session = DictationSession(
        model,
        onText = { text, isFinal ->
          sendEvent("transcript", mapOf("id" to id, "text" to text, "isFinal" to isFinal))
        },
        onEnd = { error ->
          if (current === session) {
            current = null
            keepScreenOn(false)
          }
          sendEvent("end", mapOf("id" to id, "error" to error?.toString()))
        },
      )
      current = session
      keepScreenOn(true)
      session.start(worker)
    }

    Function("stop") { current?.stop() }

    Function("abort") { current?.abort() }

    // Android gives an app in the background only silence.
    OnActivityEntersBackground { current?.stop() }

    OnDestroy {
      current?.abort()
      worker.shutdown()
      downloads.shutdownNow()
    }
  }

  private fun keepScreenOn(on: Boolean) {
    val activity = appContext.currentActivity ?: return
    activity.runOnUiThread {
      val flag = WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
      if (on) activity.window.addFlags(flag) else activity.window.clearFlags(flag)
    }
  }
}
