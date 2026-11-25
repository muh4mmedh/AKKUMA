package com.akkuma.chat.data

import android.content.Context
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

enum class ThemeMode { SYSTEM, LIGHT, DARK }

data class AppSettings(
    val systemPrompt: String = DEFAULT_SYSTEM_PROMPT,
    val temperature: Float = 0.7f,
    val topP: Float = 0.95f,
    val topK: Int = 40,
    val minP: Float = 0.05f,
    val repeatPenalty: Float = 1.05f,
    val maxTokens: Int = 2048,
    val contextSize: Int = 4096,
    val threads: Int = 0,               // 0 = automatic
    val thinking: Boolean = true,
    val showReasoning: Boolean = true,
    val themeMode: ThemeMode = ThemeMode.SYSTEM,
    val dynamicColor: Boolean = true,
    /** Absolute path of the model file, or a content:// URI picked from storage. */
    val modelLocation: String = "",
    val modelName: String = "",
) {
    companion object {
        const val DEFAULT_SYSTEM_PROMPT =
            "You are Akkuma, a helpful, direct and friendly assistant running fully offline on the user's phone. " +
                "Answer clearly. Use Markdown for code and lists."
    }
}

/** SharedPreferences-backed settings exposed as a StateFlow. */
class SettingsStore(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("settings", Context.MODE_PRIVATE)
    private val _settings = MutableStateFlow(read())
    val settings: StateFlow<AppSettings> = _settings.asStateFlow()

    private fun read(): AppSettings {
        val d = AppSettings()
        return AppSettings(
            systemPrompt = prefs.getString("systemPrompt", d.systemPrompt) ?: d.systemPrompt,
            temperature = prefs.getFloat("temperature", d.temperature),
            topP = prefs.getFloat("topP", d.topP),
            topK = prefs.getInt("topK", d.topK),
            minP = prefs.getFloat("minP", d.minP),
            repeatPenalty = prefs.getFloat("repeatPenalty", d.repeatPenalty),
            maxTokens = prefs.getInt("maxTokens", d.maxTokens),
            contextSize = prefs.getInt("contextSize", d.contextSize),
            threads = prefs.getInt("threads", d.threads),
            thinking = prefs.getBoolean("thinking", d.thinking),
            showReasoning = prefs.getBoolean("showReasoning", d.showReasoning),
            themeMode = runCatching { ThemeMode.valueOf(prefs.getString("themeMode", d.themeMode.name)!!) }.getOrDefault(d.themeMode),
            dynamicColor = prefs.getBoolean("dynamicColor", d.dynamicColor),
            modelLocation = prefs.getString("modelLocation", "") ?: "",
            modelName = prefs.getString("modelName", "") ?: "",
        )
    }

    fun update(transform: (AppSettings) -> AppSettings) {
        val s = transform(_settings.value)
        prefs.edit()
            .putString("systemPrompt", s.systemPrompt)
            .putFloat("temperature", s.temperature)
            .putFloat("topP", s.topP)
            .putInt("topK", s.topK)
            .putFloat("minP", s.minP)
            .putFloat("repeatPenalty", s.repeatPenalty)
            .putInt("maxTokens", s.maxTokens)
            .putInt("contextSize", s.contextSize)
            .putInt("threads", s.threads)
            .putBoolean("thinking", s.thinking)
            .putBoolean("showReasoning", s.showReasoning)
            .putString("themeMode", s.themeMode.name)
            .putBoolean("dynamicColor", s.dynamicColor)
            .putString("modelLocation", s.modelLocation)
            .putString("modelName", s.modelName)
            .apply()
        _settings.value = s
    }

    var downloadId: Long
        get() = prefs.getLong("downloadId", -1L)
        set(v) { prefs.edit().putLong("downloadId", v).apply() }

    var downloadFile: String
        get() = prefs.getString("downloadFile", "") ?: ""
        set(v) { prefs.edit().putString("downloadFile", v).apply() }
}
