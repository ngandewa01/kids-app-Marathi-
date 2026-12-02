package com.kidsapp.app

/** Every screen the app can show. Kept in the ViewModel so rotation does not lose the place. */
sealed interface Route {
    data object Home : Route
    data object Settings : Route
    data class Topic(val categoryId: String) : Route
    data class Learn(val categoryId: String) : Route
    data class Quiz(val categoryId: String) : Route
    data class Trace(val categoryId: String) : Route

    /** The screen Back returns to, or null on Home. */
    fun parent(): Route? = when (this) {
        Home -> null
        Settings -> Home
        is Topic -> Home
        is Learn -> Topic(categoryId)
        is Quiz -> Topic(categoryId)
        is Trace -> Topic(categoryId)
    }
}
