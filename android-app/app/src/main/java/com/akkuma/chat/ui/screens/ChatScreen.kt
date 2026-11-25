package com.akkuma.chat.ui.screens

import android.content.Context
import android.content.Intent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.DriveFileRenameOutline
import androidx.compose.material.icons.outlined.Menu
import androidx.compose.material.icons.outlined.MoreVert
import androidx.compose.material.icons.outlined.PushPin
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material.icons.outlined.Storage
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.akkuma.chat.data.Chat
import com.akkuma.chat.data.ChatMessage
import com.akkuma.chat.ui.ChatViewModel
import com.akkuma.chat.ui.EngineState
import com.akkuma.chat.ui.Screen
import com.akkuma.chat.ui.components.AssistantAvatar
import com.akkuma.chat.ui.components.AssistantMessage
import com.akkuma.chat.ui.components.UserBubble
import kotlinx.coroutines.launch
import java.text.DateFormat
import java.util.Date

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChatScreen(vm: ChatViewModel) {
    val drawer = rememberDrawerState(DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val chats by vm.chats.collectAsStateWithLifecycle()
    val currentId by vm.currentChatId.collectAsStateWithLifecycle()
    val messages by vm.messages.collectAsStateWithLifecycle()
    val streaming by vm.streaming.collectAsStateWithLifecycle()
    val engine by vm.engine.collectAsStateWithLifecycle()
    val settings by vm.settings.collectAsStateWithLifecycle()
    val search by vm.search.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current

    var editing by remember { mutableStateOf<ChatMessage?>(null) }
    val currentChat = chats.firstOrNull { it.id == currentId }

    ModalNavigationDrawer(
        drawerState = drawer,
        drawerContent = {
            ChatDrawer(
                chats = chats,
                currentId = currentId,
                search = search,
                onSearch = vm::setSearch,
                onNew = { vm.newChat(); scope.launch { drawer.close() } },
                onOpen = { vm.openChat(it); scope.launch { drawer.close() } },
                onRename = { id, t -> vm.renameChat(id, t) },
                onPin = vm::togglePin,
                onDelete = vm::deleteChat,
                onSettings = { vm.navigate(Screen.SETTINGS); scope.launch { drawer.close() } },
                onModels = { vm.navigate(Screen.MODELS); scope.launch { drawer.close() } },
            )
        },
    ) {
        Scaffold(
            topBar = {
                TopAppBar(
                    navigationIcon = {
                        IconButton(onClick = { scope.launch { drawer.open() } }) { Icon(Icons.Outlined.Menu, "Chats") }
                    },
                    title = {
                        Column {
                            Text(
                                currentChat?.title ?: "New chat",
                                maxLines = 1, overflow = TextOverflow.Ellipsis,
                                style = MaterialTheme.typography.titleMedium,
                            )
                            EngineStatusLine(engine, settings.modelName)
                        }
                    },
                    actions = {
                        if (currentId != null) {
                            IconButton(onClick = {
                                scope.launch { shareText(context, vm.exportChat(currentId!!)) }
                            }) { Icon(Icons.Outlined.Share, "Share chat") }
                        }
                        IconButton(onClick = vm::newChat) { Icon(Icons.Outlined.Add, "New chat") }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = MaterialTheme.colorScheme.surface),
                )
            },
            bottomBar = {
                Composer(
                    enabled = engine is EngineState.Ready,
                    generating = streaming != null,
                    onSend = vm::send,
                    onStop = vm::stopGeneration,
                )
            },
        ) { padding ->
            Box(Modifier.fillMaxSize().padding(padding)) {
                val showStreaming = streaming?.takeIf { it.chatId == currentId }
                if (messages.isEmpty() && showStreaming == null) {
                    EmptyState(engine, onRetry = vm::loadModel, onPrompt = vm::send, onModels = { vm.navigate(Screen.MODELS) })
                } else {
                    val listState = rememberLazyListState()
                    val total = messages.size + if (showStreaming != null) 1 else 0
                    LaunchedEffect(total, showStreaming?.content?.length, showStreaming?.reasoning?.length) {
                        if (total > 0) listState.scrollToItem(total - 1, scrollOffset = Int.MAX_VALUE / 2)
                    }
                    val lastAssistantId = messages.lastOrNull()?.takeIf { it.role == "assistant" }?.id
                    LazyColumn(
                        state = listState,
                        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp),
                        modifier = Modifier.fillMaxSize(),
                    ) {
                        items(messages, key = { it.id }) { m ->
                            if (m.role == "user") {
                                UserBubble(
                                    m.content,
                                    onEdit = if (streaming == null) ({ editing = m }) else null,
                                    onCopy = { clipboard.setText(AnnotatedString(m.content)) },
                                )
                            } else {
                                AssistantMessage(
                                    content = m.content,
                                    reasoning = m.reasoning,
                                    showReasoning = settings.showReasoning,
                                    streaming = false,
                                    stats = m.stats,
                                    onRegenerate = if (m.id == lastAssistantId && streaming == null) vm::regenerate else null,
                                    onShare = { shareText(context, m.content) },
                                )
                            }
                        }
                        if (showStreaming != null) {
                            item(key = "streaming") {
                                AssistantMessage(
                                    content = showStreaming.content,
                                    reasoning = showStreaming.reasoning,
                                    showReasoning = settings.showReasoning,
                                    streaming = true,
                                    stats = "",
                                    onRegenerate = null,
                                    onShare = {},
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    editing?.let { msg ->
        var text by remember(msg.id) { mutableStateOf(msg.content) }
        AlertDialog(
            onDismissRequest = { editing = null },
            title = { Text("Edit message") },
            text = {
                Column {
                    Text(
                        "Later messages in this chat will be replaced by a new answer.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(text, { text = it }, modifier = Modifier.fillMaxWidth(), minLines = 3)
                }
            },
            confirmButton = { TextButton(onClick = { vm.editAndResend(msg, text); editing = null }) { Text("Send") } },
            dismissButton = { TextButton(onClick = { editing = null }) { Text("Cancel") } },
        )
    }
}

@Composable
private fun EngineStatusLine(engine: EngineState, modelName: String) {
    val (text, color) = when (engine) {
        is EngineState.Ready -> (modelName.ifBlank { "Model ready" }) to MaterialTheme.colorScheme.primary
        EngineState.Loading -> "Loading model…" to MaterialTheme.colorScheme.tertiary
        EngineState.Idle -> "Starting…" to MaterialTheme.colorScheme.onSurfaceVariant
        EngineState.NoModel -> "No model" to MaterialTheme.colorScheme.error
        is EngineState.Error -> "Model error" to MaterialTheme.colorScheme.error
    }
    Text(text, style = MaterialTheme.typography.labelSmall, color = color, maxLines = 1, overflow = TextOverflow.Ellipsis)
}

@Composable
private fun EmptyState(engine: EngineState, onRetry: () -> Unit, onPrompt: (String) -> Unit, onModels: () -> Unit) {
    Column(
        Modifier.fillMaxSize().padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        AssistantAvatar(Modifier.size(56.dp))
        Spacer(Modifier.height(16.dp))
        when (engine) {
            EngineState.Loading, EngineState.Idle -> {
                Text("Loading the model into memory…", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(12.dp))
                CircularProgressIndicator()
                Spacer(Modifier.height(8.dp))
                Text(
                    "Large models can take a minute to load.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            is EngineState.Error -> {
                Text("The model couldn't be loaded", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(8.dp))
                Text(
                    engine.message, textAlign = TextAlign.Center,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TextButton(onClick = onRetry) { Text("Try again") }
                    TextButton(onClick = onModels) { Text("Choose model") }
                }
            }
            else -> {
                Text("How can I help?", style = MaterialTheme.typography.headlineSmall)
                Spacer(Modifier.height(6.dp))
                Text(
                    "Everything runs on your phone. Your chats never leave it.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center,
                )
                Spacer(Modifier.height(20.dp))
                val ideas = listOf(
                    "Explain quantum computing simply",
                    "Write a short story about a lost robot",
                    "Help me plan a 3-day trip",
                    "Write a Python function to reverse a string",
                )
                ideas.forEach {
                    AssistChip(
                        onClick = { onPrompt(it) },
                        label = { Text(it) },
                        modifier = Modifier.padding(vertical = 3.dp),
                    )
                }
            }
        }
    }
}

@Composable
private fun Composer(enabled: Boolean, generating: Boolean, onSend: (String) -> Unit, onStop: () -> Unit) {
    var text by rememberSaveable { mutableStateOf("") }
    Surface(color = MaterialTheme.colorScheme.surface, modifier = Modifier.navigationBarsPadding().imePadding()) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.Bottom,
        ) {
            TextField(
                value = text,
                onValueChange = { text = it },
                placeholder = { Text(if (enabled) "Message Akkuma" else "Waiting for model…") },
                modifier = Modifier.weight(1f),
                maxLines = 6,
                shape = RoundedCornerShape(26.dp),
                colors = TextFieldDefaults.colors(
                    focusedIndicatorColor = Color.Transparent,
                    unfocusedIndicatorColor = Color.Transparent,
                    disabledIndicatorColor = Color.Transparent,
                    focusedContainerColor = MaterialTheme.colorScheme.surfaceContainerHigh,
                    unfocusedContainerColor = MaterialTheme.colorScheme.surfaceContainerHigh,
                ),
            )
            Spacer(Modifier.size(8.dp))
            if (generating) {
                FilledIconButton(
                    onClick = onStop,
                    modifier = Modifier.size(52.dp),
                    colors = IconButtonDefaults.filledIconButtonColors(containerColor = MaterialTheme.colorScheme.error),
                ) { Icon(Icons.Filled.Stop, "Stop") }
            } else {
                FilledIconButton(
                    onClick = { onSend(text); text = "" },
                    enabled = enabled && text.isNotBlank(),
                    modifier = Modifier.size(52.dp),
                    shape = CircleShape,
                ) { Icon(Icons.AutoMirrored.Filled.Send, "Send") }
            }
        }
    }
}

@Composable
private fun ChatDrawer(
    chats: List<Chat>,
    currentId: Long?,
    search: String,
    onSearch: (String) -> Unit,
    onNew: () -> Unit,
    onOpen: (Long) -> Unit,
    onRename: (Long, String) -> Unit,
    onPin: (Chat) -> Unit,
    onDelete: (Long) -> Unit,
    onSettings: () -> Unit,
    onModels: () -> Unit,
) {
    var renaming by remember { mutableStateOf<Chat?>(null) }
    var deleting by remember { mutableStateOf<Chat?>(null) }

    ModalDrawerSheet(Modifier.widthIn(max = 330.dp)) {
        Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            AssistantAvatar()
            Text("Akkuma", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(start = 10.dp).weight(1f))
        }
        NavigationDrawerItem(
            label = { Text("New chat") },
            icon = { Icon(Icons.Outlined.Add, null) },
            selected = false,
            onClick = onNew,
            modifier = Modifier.padding(horizontal = 12.dp),
        )
        TextField(
            value = search,
            onValueChange = onSearch,
            placeholder = { Text("Search chats") },
            leadingIcon = { Icon(Icons.Outlined.Search, null) },
            singleLine = true,
            shape = RoundedCornerShape(24.dp),
            colors = TextFieldDefaults.colors(
                focusedIndicatorColor = Color.Transparent,
                unfocusedIndicatorColor = Color.Transparent,
            ),
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp),
        )
        LazyColumn(Modifier.weight(1f)) {
            if (chats.isEmpty()) {
                item {
                    Text(
                        if (search.isBlank()) "No chats yet" else "No matches",
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(24.dp),
                    )
                }
            }
            items(chats, key = { it.id }) { chat ->
                var menu by remember { mutableStateOf(false) }
                Box {
                    NavigationDrawerItem(
                        label = {
                            Column {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    if (chat.pinned) Icon(Icons.Outlined.PushPin, null, Modifier.size(14.dp).padding(end = 2.dp))
                                    Text(chat.title, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                }
                                Text(
                                    DateFormat.getDateInstance(DateFormat.MEDIUM).format(Date(chat.updatedAt)),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        },
                        icon = { Icon(Icons.Outlined.ChatBubbleOutline, null) },
                        badge = {
                            IconButton(onClick = { menu = true }, modifier = Modifier.size(32.dp)) {
                                Icon(Icons.Outlined.MoreVert, "Chat options", Modifier.size(18.dp))
                            }
                        },
                        selected = chat.id == currentId,
                        onClick = { onOpen(chat.id) },
                        modifier = Modifier.padding(horizontal = 12.dp),
                    )
                    DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                        DropdownMenuItem(
                            text = { Text("Rename") },
                            leadingIcon = { Icon(Icons.Outlined.DriveFileRenameOutline, null) },
                            onClick = { menu = false; renaming = chat },
                        )
                        DropdownMenuItem(
                            text = { Text(if (chat.pinned) "Unpin" else "Pin") },
                            leadingIcon = { Icon(Icons.Outlined.PushPin, null) },
                            onClick = { menu = false; onPin(chat) },
                        )
                        DropdownMenuItem(
                            text = { Text("Delete") },
                            leadingIcon = { Icon(Icons.Outlined.Delete, null) },
                            onClick = { menu = false; deleting = chat },
                        )
                    }
                }
            }
        }
        HorizontalDivider()
        NavigationDrawerItem(
            label = { Text("Models") },
            icon = { Icon(Icons.Outlined.Storage, null) },
            selected = false, onClick = onModels,
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 2.dp),
        )
        NavigationDrawerItem(
            label = { Text("Settings") },
            icon = { Icon(Icons.Outlined.Settings, null) },
            selected = false, onClick = onSettings,
            modifier = Modifier.padding(horizontal = 12.dp).padding(bottom = 12.dp),
        )
    }

    renaming?.let { chat ->
        var t by remember(chat.id) { mutableStateOf(chat.title) }
        AlertDialog(
            onDismissRequest = { renaming = null },
            title = { Text("Rename chat") },
            text = { OutlinedTextField(t, { t = it }, singleLine = true) },
            confirmButton = { TextButton(onClick = { onRename(chat.id, t); renaming = null }) { Text("Save") } },
            dismissButton = { TextButton(onClick = { renaming = null }) { Text("Cancel") } },
        )
    }
    deleting?.let { chat ->
        AlertDialog(
            onDismissRequest = { deleting = null },
            title = { Text("Delete chat?") },
            text = { Text("\"${chat.title}\" will be permanently deleted.") },
            confirmButton = { TextButton(onClick = { onDelete(chat.id); deleting = null }) { Text("Delete") } },
            dismissButton = { TextButton(onClick = { deleting = null }) { Text("Cancel") } },
        )
    }
}

fun shareText(context: Context, text: String) {
    val send = Intent(Intent.ACTION_SEND).apply {
        type = "text/plain"
        putExtra(Intent.EXTRA_TEXT, text)
    }
    context.startActivity(Intent.createChooser(send, "Share"))
}
