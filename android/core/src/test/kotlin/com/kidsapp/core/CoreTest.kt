package com.kidsapp.core

import kotlin.random.Random
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertFailsWith
import kotlin.test.assertNotEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class CoreTest {

    private val sample = """
        {
          "id": "marathi",
          "lang": "mr-IN",
          "regions": ["IN-MH"],
          "ui": { "learn": "शिका", "quiz": "खेळ" },
          "categories": [
            {
              "id": "alphabet", "emoji": "🔤", "title": "अक्षरे",
              "items": [
                { "id": "alphabet-1", "name": "अननस", "emoji": "🍍", "symbol": "अ" },
                { "id": "alphabet-2", "name": "आंबा", "emoji": "🥭", "symbol": "आ" },
                { "id": "alphabet-3", "name": "इंजिन", "emoji": "🚂", "symbol": "इ" }
              ]
            },
            {
              "id": "animals", "title": "प्राणी",
              "items": [
                { "id": "animal-dog", "name": "कुत्रा", "emoji": "🐶" },
                { "id": "animal-cat", "name": "मांजर", "emoji": "🐱" },
                { "id": "animal-cow", "name": "गाय", "emoji": "🐄" }
              ]
            }
          ]
        }
    """.trimIndent()

    private val content = ContentParser.parse(sample)
    private val alphabet = content.category("alphabet")!!
    private val animals = content.category("animals")!!

    @Test
    fun parsesLanguageAndUiText() {
        assertEquals("mr-IN", content.lang)
        assertEquals(listOf("IN-MH"), content.regions)
        assertEquals("शिका", content.text("learn"))
        assertEquals("missingKey", content.text("missingKey"))
    }

    @Test
    fun onlySymbolItemsAreTraceable() {
        assertTrue(alphabet.items[0].isTraceable)
        assertFalse(animals.items[0].isTraceable)
    }

    @Test
    fun pictureUsesEmojiThenSymbol() {
        assertEquals("🍍", alphabet.items[0].picture)
        val symbolOnly = Item(id = "n", name = "एक", symbol = "१")
        assertEquals("१", symbolOnly.picture)
    }

    @Test
    fun spokenSaysLetterThenWordForLetters() {
        assertEquals("अ अननस", alphabet.items[0].spoken)
        assertEquals("कुत्रा", animals.items[0].spoken)
        val digit = Item(id = "n", name = "एक", symbol = "१")
        assertEquals("एक", digit.spoken)
    }

    @Test
    fun ignoresUnknownJsonFields() {
        val parsed = ContentParser.parse("""{"id":"x","lang":"en-IN","ui":{},"categories":[],"extra":1}""")
        assertEquals("x", parsed.id)
    }

    @Test
    fun quizOffersThreeDistinctOptionsIncludingTheAnswer() {
        val session = QuizSession(animals, Random(1))
        assertEquals(animals.items.size, session.total)
        for (q in session.questions) {
            assertEquals(3, q.options.size)
            assertEquals(3, q.options.map { it.id }.toSet().size)
            assertTrue(q.options.any { it.id == q.target.id })
        }
    }

    @Test
    fun wrongAnswerEliminatesOptionAndNeverCounts() {
        val session = QuizSession(animals, Random(7))
        val q = session.current!!
        val wrong = q.options.first { it.id != q.target.id }

        assertEquals(AnswerResult.WRONG, session.answer(wrong))
        assertTrue(session.isEliminated(wrong))
        // Tapping the same wrong option again does nothing.
        assertEquals(AnswerResult.IGNORED, session.answer(wrong))
        assertFalse(session.next(), "cannot move on before solving")

        assertEquals(AnswerResult.CORRECT, session.answer(q.target))
        assertTrue(session.solved)
        assertEquals(0, session.correctFirstTry, "a question solved after a mistake is not a first-try success")
    }

    @Test
    fun firstTryAnswersCountTowardStars() {
        val session = QuizSession(animals, Random(3))
        while (!session.isFinished) {
            session.answer(session.current!!.target)
            session.next()
        }
        assertEquals(animals.items.size, session.correctFirstTry)
        assertEquals(3, session.stars())
    }

    @Test
    fun answersAfterSolvingAreIgnored() {
        val session = QuizSession(animals, Random(5))
        val target = session.current!!.target
        session.answer(target)
        val other = session.current!!.options.first { it.id != target.id }
        assertEquals(AnswerResult.IGNORED, session.answer(other))
    }

    @Test
    fun starsDependOnAccuracy() {
        assertEquals(0, StarRating.forScore(0, 0))
        assertEquals(3, StarRating.forScore(9, 10))
        assertEquals(2, StarRating.forScore(6, 10))
        assertEquals(1, StarRating.forScore(1, 10))
    }

    @Test
    fun quizNeedsAtLeastThreeItems() {
        val tiny = Category(id = "t", title = "t", items = alphabet.items.take(2))
        assertFailsWith<IllegalArgumentException> { QuizSession(tiny) }
    }

    @Test
    fun progressOnlyGoesUp() {
        val p = Progress().recordStars("animals", 3).recordStars("animals", 1)
        assertEquals(3, p.starsFor("animals"))
        assertEquals(0, p.starsFor("fruits"))
    }

    @Test
    fun badgeFollowsTotalStars() {
        assertEquals(Badge.NONE, Progress().badge(categoryCount = 4))
        val bronze = Progress(mapOf("a" to 3, "b" to 0, "c" to 0, "d" to 0)).badge(4)
        assertEquals(Badge.BRONZE, bronze)
        val gold = Progress(mapOf("a" to 3, "b" to 3, "c" to 3, "d" to 3)).badge(4)
        assertEquals(Badge.GOLD, gold)
        assertNotEquals(Badge.NONE, gold)
        assertNull(content.category("missing"))
    }
}
