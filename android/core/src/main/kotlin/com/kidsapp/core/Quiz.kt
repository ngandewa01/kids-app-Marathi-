package com.kidsapp.core

import kotlin.random.Random

enum class AnswerResult { CORRECT, WRONG, IGNORED }

data class Question(val target: Item, val options: List<Item>)

/**
 * One round of a quiz over a single category.
 *
 * Rules that keep it kind for young children:
 * - A wrong tap only removes that option; the child can keep trying.
 * - Stars are earned for first-try answers, so retrying is never punished
 *   harshly, but accuracy still matters.
 */
class QuizSession(
    val category: Category,
    random: Random = Random.Default,
) {
    init {
        require(category.items.size >= 3) { "A quiz needs at least 3 items" }
    }

    val questions: List<Question> = category.items.shuffled(random).map { target ->
        val distractors = category.items.filter { it.id != target.id }.shuffled(random).take(2)
        Question(target, (distractors + target).shuffled(random))
    }

    val total: Int get() = questions.size

    var index: Int = 0
        private set

    /** Questions answered correctly on the first try. */
    var correctFirstTry: Int = 0
        private set

    /** True once the current question has been answered correctly. */
    var solved: Boolean = false
        private set

    private var wrongThisQuestion = 0
    private val eliminated = mutableSetOf<String>()

    val current: Question? get() = questions.getOrNull(index)

    val isFinished: Boolean get() = index >= questions.size

    fun isEliminated(item: Item): Boolean = item.id in eliminated

    fun answer(choice: Item): AnswerResult {
        val question = current ?: return AnswerResult.IGNORED
        if (solved || choice.id in eliminated) return AnswerResult.IGNORED
        return if (choice.id == question.target.id) {
            solved = true
            if (wrongThisQuestion == 0) correctFirstTry++
            AnswerResult.CORRECT
        } else {
            wrongThisQuestion++
            eliminated += choice.id
            AnswerResult.WRONG
        }
    }

    /** Moves on after the current question is solved. Returns false if it is not solved yet. */
    fun next(): Boolean {
        if (!solved) return false
        index++
        solved = false
        wrongThisQuestion = 0
        eliminated.clear()
        return true
    }

    fun stars(): Int = StarRating.forScore(correctFirstTry, total)
}

object StarRating {
    /** 3 stars at 90% or better, 2 at 60% or better, otherwise 1. Finishing always earns a star. */
    fun forScore(correct: Int, total: Int): Int {
        if (total <= 0) return 0
        val ratio = correct.toDouble() / total
        return when {
            ratio >= 0.9 -> 3
            ratio >= 0.6 -> 2
            else -> 1
        }
    }
}
