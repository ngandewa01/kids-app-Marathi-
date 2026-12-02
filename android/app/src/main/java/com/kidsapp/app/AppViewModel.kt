package com.kidsapp.app

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.kidsapp.app.audio.Feedback
import com.kidsapp.app.data.KidsStore
import com.kidsapp.app.data.dataStore
import com.kidsapp.core.AppContent
import com.kidsapp.core.ContentParser
import com.kidsapp.core.Progress
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class AppViewModel(application: Application) : AndroidViewModel(application) {

    /** This app's language and content, generated into assets/content.json for each flavor. */
    val content: AppContent = application.assets.open("content.json").bufferedReader().use { reader ->
        ContentParser.parse(reader.readText())
    }

    private val store = KidsStore(application.dataStore)

    val progress: StateFlow<Progress> = store.progress.stateIn(viewModelScope, SharingStarted.Eagerly, Progress())
    val soundOn: StateFlow<Boolean> = store.sound.stateIn(viewModelScope, SharingStarted.Eagerly, true)
    val voiceOn: StateFlow<Boolean> = store.voice.stateIn(viewModelScope, SharingStarted.Eagerly, true)

    val feedback = Feedback(application, content.lang)

    private val _route = MutableStateFlow<Route>(Route.Home)
    val route: StateFlow<Route> = _route.asStateFlow()

    fun navigate(to: Route) {
        _route.value = to
    }

    /** Goes to the parent screen. Returns false when already on Home. */
    fun back(): Boolean {
        val parent = _route.value.parent() ?: return false
        _route.value = parent
        return true
    }

    fun recordStars(categoryId: String, stars: Int) {
        viewModelScope.launch { store.recordStars(categoryId, stars) }
    }

    fun setSound(on: Boolean) {
        viewModelScope.launch { store.setSound(on) }
    }

    fun setVoice(on: Boolean) {
        viewModelScope.launch { store.setVoice(on) }
    }

    fun resetProgress() {
        viewModelScope.launch { store.resetProgress() }
    }

    override fun onCleared() {
        feedback.release()
        super.onCleared()
    }
}
