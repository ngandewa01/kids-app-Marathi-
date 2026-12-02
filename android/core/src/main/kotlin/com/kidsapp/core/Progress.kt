package com.kidsapp.core

/** Best star count per category. Only ever goes up. */
data class Progress(val bestStars: Map<String, Int> = emptyMap()) {

    fun starsFor(categoryId: String): Int = bestStars[categoryId] ?: 0

    fun recordStars(categoryId: String, stars: Int): Progress {
        val best = maxOf(stars, starsFor(categoryId))
        return copy(bestStars = bestStars + (categoryId to best))
    }

    fun totalStars(): Int = bestStars.values.sum()

    /** Stars available if every category were completed with 3 stars. */
    fun maxStars(categoryCount: Int): Int = categoryCount * MAX_STARS_PER_CATEGORY

    fun badge(categoryCount: Int): Badge {
        val max = maxStars(categoryCount)
        if (max == 0) return Badge.NONE
        return Badge.forFraction(totalStars().toDouble() / max)
    }

    companion object {
        const val MAX_STARS_PER_CATEGORY = 3
    }
}

enum class Badge(val threshold: Double) {
    NONE(0.0),
    BRONZE(0.2),
    SILVER(0.5),
    GOLD(0.9);

    companion object {
        fun forFraction(fraction: Double): Badge = entries.lastOrNull { fraction >= it.threshold } ?: NONE
    }
}
