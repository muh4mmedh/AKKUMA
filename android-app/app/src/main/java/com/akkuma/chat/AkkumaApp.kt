package com.akkuma.chat

import android.app.Application
import com.akkuma.chat.data.ChatRepository
import com.akkuma.chat.data.ModelManager
import com.akkuma.chat.data.SettingsStore

class AkkumaApp : Application() {
    lateinit var repository: ChatRepository
        private set
    lateinit var settings: SettingsStore
        private set
    lateinit var models: ModelManager
        private set

    override fun onCreate() {
        super.onCreate()
        repository = ChatRepository(this)
        settings = SettingsStore(this)
        models = ModelManager(this, settings)
    }
}
