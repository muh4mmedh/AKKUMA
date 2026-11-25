package com.akkuma.chat.llm

import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.asCoroutineDispatcher
import kotlinx.coroutines.withContext
import java.util.concurrent.Executors

/** One message as seen by the model. Roles: "system", "user", "assistant". */
data class PromptMessage(val role: String, val content: String)

data class SamplingConfig(
    val temperature: Float,
    val topP: Float,
    val topK: Int,
    val minP: Float,
    val repeatPenalty: Float,
    val maxTokens: Int,
    val thinking: Boolean,
)

data class GenerationStats(
    val promptTokens: Int,
    val cachedTokens: Int,
    val generatedTokens: Int,
    val promptTokensPerSec: Double,
    val genTokensPerSec: Double,
)

class EngineException(message: String) : Exception(message)

/**
 * Thin Kotlin wrapper over the JNI bridge in engine.cpp.
 * All native work runs on one dedicated thread, so calls never overlap.
 */
object LlamaEngine {

    fun interface StreamCallback {
        /** Called with the full text so far. Return false to stop generating. */
        fun onUpdate(content: String, reasoning: String): Boolean
    }

    val dispatcher: CoroutineDispatcher =
        Executors.newSingleThreadExecutor { r -> Thread(null, r, "llama-engine", 64L * 1024 * 1024) }
            .asCoroutineDispatcher()

    @Volatile private var initialized = false
    @Volatile var loadedPath: String? = null
        private set

    init {
        System.loadLibrary("akkuma")
    }

    private external fun nativeInit(libDir: String)
    private external fun nativeLoad(path: String, nCtx: Int, nThreads: Int, useMmap: Boolean): Int
    private external fun nativeModelInfo(): String
    private external fun nativeStop()
    private external fun nativeGenerate(
        roles: Array<String>, contents: Array<String>,
        temp: Float, topP: Float, topK: Int, minP: Float, repeatPenalty: Float,
        maxTokens: Int, thinking: Boolean, callback: StreamCallback,
    ): Int
    private external fun nativeLastStats(): DoubleArray
    private external fun nativeUnload()

    suspend fun init(nativeLibDir: String) = withContext(dispatcher) {
        if (!initialized) {
            nativeInit(nativeLibDir)
            initialized = true
        }
    }

    /** Loads a GGUF model. Returns a short human-readable description. */
    suspend fun load(path: String, contextSize: Int, threads: Int): String = withContext(dispatcher) {
        loadedPath = null
        when (nativeLoad(path, contextSize, threads, true)) {
            0 -> {
                loadedPath = path
                nativeModelInfo()
            }
            1 -> throw EngineException(
                "Couldn't load the model. The file may be incomplete or corrupt, or this device doesn't have enough memory."
            )
            else -> throw EngineException(
                "The model loaded but the context couldn't be created. Try a smaller context size in Settings."
            )
        }
    }

    suspend fun generate(
        messages: List<PromptMessage>,
        config: SamplingConfig,
        callback: StreamCallback,
    ): GenerationStats = withContext(dispatcher) {
        val rc = nativeGenerate(
            messages.map { it.role }.toTypedArray(),
            messages.map { it.content }.toTypedArray(),
            config.temperature, config.topP, config.topK, config.minP, config.repeatPenalty,
            config.maxTokens, config.thinking, callback,
        )
        when (rc) {
            0 -> Unit
            1 -> throw EngineException("No model is loaded.")
            3 -> throw EngineException("This message is too long for the context window. Increase the context size in Settings.")
            else -> throw EngineException("Generation failed inside the model runtime.")
        }
        val s = nativeLastStats()
        GenerationStats(s[0].toInt(), s[1].toInt(), s[2].toInt(), s[3], s[4])
    }

    /** Safe to call from any thread; generation stops after the current token. */
    fun stop() = nativeStop()

    suspend fun unload() {
        nativeStop()
        withContext(dispatcher) {
            nativeUnload()
            loadedPath = null
        }
    }
}
