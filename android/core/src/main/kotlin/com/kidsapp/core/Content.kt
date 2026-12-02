package com.kidsapp.core

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** One app for one language. Generated from locales/<lang>.json and content/items.json. */
@Serializable
data class AppContent(
    val id: String,
    val lang: String,
    val regions: List<String> = emptyList(),
    val ui: Map<String, String>,
    val categories: List<Category>,
) {
    fun category(id: String): Category? = categories.firstOrNull { it.id == id }

    /** UI text in this app's language. Falls back to the key so a missing string is visible, not blank. */
    fun text(key: String): String = ui[key] ?: key
}

@Serializable
data class Category(
    val id: String,
    val emoji: String = "",
    val title: String,
    val items: List<Item>,
)

@Serializable
data class Item(
    val id: String,
    val name: String,
    val emoji: String? = null,
    val symbol: String? = null,
    /** Asset path of a picture (for example images/swar-1.png), when one exists for this item. */
    val image: String? = null,
    /** Extra pictures for animation, by name: "blink", "wave1" … "wave4". */
    val frames: Map<String, String> = emptyMap(),
) {
    /** True when the picture has frames to animate between (a blink, a wave). */
    val animated: Boolean get() = image != null && frames.isNotEmpty()

    /** True when the item has a picture to show: an image file or an emoji. */
    val hasPicture: Boolean get() = image != null || !emoji.isNullOrEmpty()

    /** Letters and digits can be traced with a finger. Pictures cannot. */
    val isTraceable: Boolean get() = !symbol.isNullOrEmpty()

    /** What the child looks at: the emoji if there is one, otherwise the written symbol. */
    val picture: String get() = emoji?.takeIf { it.isNotEmpty() } ?: symbol.orEmpty()
}

object ContentParser {
    private val json = Json { ignoreUnknownKeys = true }

    fun parse(text: String): AppContent = json.decodeFromString(AppContent.serializer(), text)
}
