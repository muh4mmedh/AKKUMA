package com.akkuma.chat.ui

import android.app.Application
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.akkuma.chat.AkkumaApp
import com.akkuma.chat.data.AppSettings
import com.akkuma.chat.data.Chat
import com.akkuma.chat.data.ChatMessage
import com.akkuma.chat.data.DownloadStatus
import com.akkuma.chat.data.ModelCatalog
import com.akkuma.chat.data.ModelVariant
import com.akkuma.chat.llm.LlamaEngine
import com.akkuma.chat.llm.PromptMessage
import com.akkuma.chat.llm.SamplingConfig
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

sealed class EngineState {
    data object NoModel : EngineState()
    data object Idle : EngineState()
    data object Loading : EngineState()
    data class Ready(val info: String) : EngineState()
    data class Error(val message: String) : EngineState()
}

/** The reply currently being generated (not yet saved). */
data class StreamingReply(val chatId: Long, val content: String, val reasoning: String)

enum class Screen { CHAT, SETTINGS, MODELS }

@OptIn(ExperimentalCoroutinesApi::class)
class ChatViewModel(app: Application) : AndroidViewModel(app) {
    private val container = (app as AkkumaApp)
    private val repo = container.repository
    private val settingsStore = container.settings
    val models = container.models

    val settings: StateFlow<AppSettings> = settingsStore.settings

    private val _engine = MutableStateFlow<EngineState>(EngineState.Idle)
    val engine = _engine.asStateFlow()

    private val _screen = MutableStateFlow(Screen.CHAT)
    val screen = _screen.asStateFlow()

    private val _currentChatId = MutableStateFlow<Long?>(null)
    val currentChatId = _currentChatId.asStateFlow()

    private val _search = MutableStateFlow("")
    val search = _search.asStateFlow()

    val chats: StateFlow<List<Chat>> = _search
        .flatMapLatest { repo.observeChats(it) }
        .stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())

    val messages: StateFlow<List<ChatMessage>> = _currentChatId
        .flatMapLatest { id -> if (id == null) flowOf(emptyList()) else repo.observeMessages(id) }
        .stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())

    private val _streaming = MutableStateFlow<StreamingReply?>(null)
    val streaming = _streaming.asStateFlow()

    private val _download = MutableStateFlow<DownloadStatus>(DownloadStatus.Idle)
    val download = _download.asStateFlow()

    private val _toast = MutableStateFlow<String?>(null)
    val toast = _toast.asStateFlow()

    private var generationJob: Job? = null
    private var downloadPoll: Job? = null

    val isGenerating: Boolean get() = generationJob?.isActive == true

    init {
        viewModelScope.launch {
            LlamaEngine.init(app.applicationInfo.nativeLibraryDir)
            if (settings.value.modelLocation.isBlank()) {
                // adopt a model that finished downloading while the app was closed
                models.downloadedVariants().firstOrNull()?.let { useDownloaded(it) }
                    ?: run { _engine.value = EngineState.NoModel }
            } else {
                loadModel()
            }
        }
        if (settingsStore.downloadId >= 0) pollDownload()
    }

    fun consumeToast() { _toast.value = null }
    fun navigate(s: Screen) { _screen.value = s }
    fun setSearch(q: String) { _search.value = q }

    // ---------------------------------------------------------------- model

    fun loadModel() {
        val s = settings.value
        if (s.modelLocation.isBlank()) { _engine.value = EngineState.NoModel; return }
        if (_engine.value == EngineState.Loading) return
        viewModelScope.launch {
            _engine.value = EngineState.Loading
            try {
                val path = models.resolvePath(s.modelLocation)
                val info = LlamaEngine.load(path, s.contextSize, s.threads)
                _engine.value = EngineState.Ready(info)
            } catch (e: Exception) {
                _engine.value = EngineState.Error(e.message ?: "Failed to load model.")
            }
        }
    }

    fun useDownloaded(variant: ModelVariant) {
        settingsStore.update {
            it.copy(modelLocation = models.localFile(variant).absolutePath, modelName = "${ModelCatalog.MODEL_NAME} ${variant.id}")
        }
        reloadModel()
    }

    fun usePickedFile(uri: Uri) {
        try {
            val name = models.rememberPickedFile(uri)
            if (!name.endsWith(".gguf", ignoreCase = true)) {
                _toast.value = "That doesn't look like a .gguf model file."
                return
            }
            settingsStore.update { it.copy(modelLocation = uri.toString(), modelName = name.removeSuffix(".gguf")) }
            reloadModel()
        } catch (e: Exception) {
            _toast.value = "Couldn't use that file: ${e.message}"
        }
    }

    fun reloadModel() {
        viewModelScope.launch {
            stopGeneration()
            generationJob?.join()
            LlamaEngine.unload()
            models.releaseFd()
            _engine.value = EngineState.Idle
            loadModel()
        }
    }

    fun forgetModel() {
        viewModelScope.launch {
            stopGeneration()
            LlamaEngine.unload()
            models.releaseFd()
            settingsStore.update { it.copy(modelLocation = "", modelName = "") }
            _engine.value = EngineState.NoModel
        }
    }

    fun deleteVariant(variant: ModelVariant) {
        val inUse = settings.value.modelLocation == models.localFile(variant).absolutePath
        viewModelScope.launch {
            if (inUse) {
                LlamaEngine.unload()
                settingsStore.update { it.copy(modelLocation = "", modelName = "") }
                _engine.value = EngineState.NoModel
            }
            models.deleteVariant(variant)
            _toast.value = "Deleted ${variant.id}"
        }
    }

    fun startDownload(variant: ModelVariant) {
        val free = models.freeStorageBytes()
        if (free < variant.sizeBytes + 200L * 1024 * 1024) {
            _toast.value = "Not enough storage: ${com.akkuma.chat.data.formatBytes(variant.sizeBytes)} needed, " +
                "${com.akkuma.chat.data.formatBytes(free)} free."
            return
        }
        models.startDownload(variant)
        pollDownload()
    }

    fun cancelDownload() {
        models.cancelDownload()
        _download.value = DownloadStatus.Idle
    }

    private fun pollDownload() {
        downloadPoll?.cancel()
        downloadPoll = viewModelScope.launch {
            while (isActive) {
                val st = models.queryDownload()
                _download.value = st
                when (st) {
                    is DownloadStatus.Done -> {
                        val v = ModelCatalog.variants.first { models.localFile(it) == st.file }
                        _toast.value = "Model downloaded"
                        useDownloaded(v)
                        _download.value = DownloadStatus.Idle
                        return@launch
                    }
                    is DownloadStatus.Failed, DownloadStatus.Idle -> return@launch
                    else -> delay(1000)
                }
            }
        }
    }

    // ---------------------------------------------------------------- settings

    fun updateSettings(transform: (AppSettings) -> AppSettings) {
        val before = settings.value
        settingsStore.update(transform)
        val after = settings.value
        if (before.contextSize != after.contextSize || before.threads != after.threads) {
            if (after.modelLocation.isNotBlank()) reloadModel()
        }
    }

    // ---------------------------------------------------------------- chats

    fun openChat(id: Long?) {
        _currentChatId.value = id
        _screen.value = Screen.CHAT
    }

    fun newChat() = openChat(null)

    fun renameChat(id: Long, title: String) = viewModelScope.launch {
        if (title.isNotBlank()) repo.renameChat(id, title.trim())
    }

    fun togglePin(chat: Chat) = viewModelScope.launch { repo.setPinned(chat.id, !chat.pinned) }

    fun deleteChat(id: Long) = viewModelScope.launch {
        if (_streaming.value?.chatId == id) stopGeneration()
        repo.deleteChat(id)
        if (_currentChatId.value == id) _currentChatId.value = null
    }

    fun deleteAllChats() = viewModelScope.launch {
        stopGeneration()
        repo.deleteAll()
        _currentChatId.value = null
    }

    suspend fun exportChat(id: Long): String = repo.exportChat(id)

    // ---------------------------------------------------------------- generation

    fun send(text: String) {
        val msg = text.trim()
        if (msg.isEmpty() || isGenerating) return
        if (_engine.value !is EngineState.Ready) {
            _toast.value = "The model isn't ready yet."
            return
        }
        generationJob = viewModelScope.launch {
            val chatId = _currentChatId.value ?: repo.createChat(titleFrom(msg)).also { _currentChatId.value = it }
            repo.addMessage(chatId, "user", msg)
            runGeneration(chatId)
        }
    }

    /** Re-generates the last assistant reply. */
    fun regenerate() {
        val chatId = _currentChatId.value ?: return
        if (isGenerating || _engine.value !is EngineState.Ready) return
        generationJob = viewModelScope.launch {
            val msgs = repo.messages(chatId)
            val last = msgs.lastOrNull() ?: return@launch
            if (last.role == "assistant") repo.deleteFrom(chatId, last.id)
            runGeneration(chatId)
        }
    }

    /** Replaces a user message (and everything after it) with edited text, then answers again. */
    fun editAndResend(message: ChatMessage, newText: String) {
        val text = newText.trim()
        if (text.isEmpty() || isGenerating || _engine.value !is EngineState.Ready) return
        generationJob = viewModelScope.launch {
            repo.deleteFrom(message.chatId, message.id)
            repo.addMessage(message.chatId, "user", text)
            runGeneration(message.chatId)
        }
    }

    fun stopGeneration() {
        if (isGenerating) LlamaEngine.stop()
    }

    private suspend fun runGeneration(chatId: Long) {
        val s = settings.value
        val history = repo.messages(chatId)
        val prompt = buildList {
            if (s.systemPrompt.isNotBlank()) add(PromptMessage("system", s.systemPrompt))
            history.forEach { add(PromptMessage(it.role, it.content)) }
        }
        _streaming.value = StreamingReply(chatId, "", "")
        var content = ""
        var reasoning = ""
        try {
            val stats = LlamaEngine.generate(
                prompt,
                SamplingConfig(s.temperature, s.topP, s.topK, s.minP, s.repeatPenalty, s.maxTokens, s.thinking),
            ) { c, r ->
                content = c
                reasoning = r
                _streaming.value = StreamingReply(chatId, c, r)
                true
            }
            val statsText = "%.1f tok/s · %d tokens".format(stats.genTokensPerSec, stats.generatedTokens)
            if (content.isNotBlank() || reasoning.isNotBlank()) {
                repo.addMessage(chatId, "assistant", content.trim(), reasoning.trim(), statsText)
            }
        } catch (e: Exception) {
            if (content.isNotBlank()) repo.addMessage(chatId, "assistant", content.trim(), reasoning.trim())
            _toast.value = e.message ?: "Generation failed."
        } finally {
            _streaming.value = null
        }
    }

    private fun titleFrom(text: String): String {
        val line = text.lineSequence().first().trim()
        return if (line.length <= 40) line else line.take(40).trimEnd() + "…"
    }

    override fun onCleared() {
        LlamaEngine.stop()
        super.onCleared()
    }
}
