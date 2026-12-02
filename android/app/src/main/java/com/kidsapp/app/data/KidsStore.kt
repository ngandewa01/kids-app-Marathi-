package com.kidsapp.app.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.kidsapp.core.Progress
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "kids_prefs")

/** Saves progress and settings on this device. Nothing leaves the phone. */
class KidsStore(private val ds: DataStore<Preferences>) {

    val progress: Flow<Progress> = ds.data.map { prefs ->
        val best = prefs.asMap().entries
            .filter { it.key.name.startsWith(PREFIX) && it.value is Int }
            .associate { it.key.name.removePrefix(PREFIX) to (it.value as Int) }
        Progress(best)
    }

    val sound: Flow<Boolean> = ds.data.map { it[SOUND] ?: true }
    val voice: Flow<Boolean> = ds.data.map { it[VOICE] ?: true }

    suspend fun recordStars(categoryId: String, stars: Int) {
        ds.edit { prefs ->
            val key = intPreferencesKey(PREFIX + categoryId)
            prefs[key] = maxOf(stars, prefs[key] ?: 0)
        }
    }

    suspend fun setSound(on: Boolean) {
        ds.edit { it[SOUND] = on }
    }

    suspend fun setVoice(on: Boolean) {
        ds.edit { it[VOICE] = on }
    }

    suspend fun resetProgress() {
        ds.edit { prefs ->
            prefs.asMap().keys
                .filter { it.name.startsWith(PREFIX) }
                .forEach { key -> prefs.remove(intPreferencesKey(key.name)) }
        }
    }

    private companion object {
        const val PREFIX = "best_"
        val SOUND = booleanPreferencesKey("sound")
        val VOICE = booleanPreferencesKey("voice")
    }
}
