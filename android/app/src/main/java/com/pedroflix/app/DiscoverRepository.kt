package com.pedroflix.app

import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.Executors

data class DiscoverItem(
    val title: String,
    val year: Int?,
    val category: String,
    val seeders: Int? = null,
    val languages: List<String> = emptyList(),
    val lang: String? = null
)

data class DiscoverSection(
    val id: String,
    val title: String,
    val subtitle: String,
    val items: List<DiscoverItem>
)

object DiscoverRepository {
    private val io = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    @Volatile private var cache: List<DiscoverSection>? = null
    @Volatile private var cachedAt = 0L

    private val fallbackTrending = listOf(
        DiscoverItem("Dune: Part Two", 2024, "movie"),
        DiscoverItem("Oppenheimer", 2023, "movie"),
        DiscoverItem("Poor Things", 2023, "movie"),
        DiscoverItem("The Batman", 2022, "movie"),
        DiscoverItem("Everything Everywhere All at Once", 2022, "movie"),
        DiscoverItem("Severance", 2022, "tv"),
        DiscoverItem("The Last of Us", 2023, "tv"),
        DiscoverItem("Shogun", 2024, "tv"),
        DiscoverItem("The Bear", 2022, "tv"),
        DiscoverItem("Fallout", 2024, "tv"),
        DiscoverItem("Dune: Prophecy", 2024, "tv"),
        DiscoverItem("Wicked", 2024, "movie")
    )

    private val newMovies = listOf(
        DiscoverItem("Dune: Part Two", 2024, "movie"),
        DiscoverItem("Deadpool & Wolverine", 2024, "movie"),
        DiscoverItem("Inside Out 2", 2024, "movie"),
        DiscoverItem("Gladiator II", 2024, "movie"),
        DiscoverItem("Nosferatu", 2024, "movie"),
        DiscoverItem("The Substance", 2024, "movie"),
        DiscoverItem("Anora", 2024, "movie"),
        DiscoverItem("Furiosa: A Mad Max Saga", 2024, "movie"),
        DiscoverItem("Alien: Romulus", 2024, "movie"),
        DiscoverItem("Conclave", 2024, "movie"),
        DiscoverItem("Sinners", 2025, "movie"),
        DiscoverItem("Superman", 2025, "movie"),
        DiscoverItem("F1", 2025, "movie"),
        DiscoverItem("Avatar: Fire and Ash", 2025, "movie"),
        DiscoverItem("Wicked: For Good", 2025, "movie"),
        DiscoverItem("The Fantastic Four: First Steps", 2025, "movie")
    )

    private val spanishReleases = listOf(
        DiscoverItem("La habitación de al lado", 2024, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("El 47", 2024, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("La infiltrada", 2024, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("Segundo premio", 2024, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("Marco", 2024, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("Casa en llamas", 2024, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("Emilia Pérez", 2024, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("Culpa tuya", 2024, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("Ocho apellidos marroquís", 2023, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("Robot Dreams", 2023, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("La sociedad de la nieve", 2023, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("20.000 especies de abejas", 2023, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("Que nadie duerma", 2023, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("Dune: Part Two", 2024, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("Deadpool & Wolverine", 2024, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("Inside Out 2", 2024, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("Gladiator II", 2024, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("Nosferatu", 2024, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("Wicked", 2024, "movie", languages = listOf("spa"), lang = "spa"),
        DiscoverItem("The Substance", 2024, "movie", languages = listOf("spa"), lang = "spa")
    )

    private val popularMovies = listOf(
        DiscoverItem("The Shawshank Redemption", 1994, "movie"),
        DiscoverItem("The Godfather", 1972, "movie"),
        DiscoverItem("Pulp Fiction", 1994, "movie"),
        DiscoverItem("Inception", 2010, "movie"),
        DiscoverItem("Interstellar", 2014, "movie"),
        DiscoverItem("The Matrix", 1999, "movie"),
        DiscoverItem("Parasite", 2019, "movie"),
        DiscoverItem("Blade Runner 2049", 2017, "movie"),
        DiscoverItem("Mad Max: Fury Road", 2015, "movie"),
        DiscoverItem("The Dark Knight", 2008, "movie"),
        DiscoverItem("Fight Club", 1999, "movie"),
        DiscoverItem("Forrest Gump", 1994, "movie"),
        DiscoverItem("Goodfellas", 1990, "movie"),
        DiscoverItem("Spirited Away", 2001, "movie"),
        DiscoverItem("Top Gun: Maverick", 2022, "movie"),
        DiscoverItem("Batman Begins", 2005, "movie")
    )

    private val popularSeries = listOf(
        DiscoverItem("Breaking Bad", 2008, "tv"),
        DiscoverItem("Game of Thrones", 2011, "tv"),
        DiscoverItem("The Sopranos", 1999, "tv"),
        DiscoverItem("The Wire", 2002, "tv"),
        DiscoverItem("Better Call Saul", 2015, "tv"),
        DiscoverItem("The Last of Us", 2023, "tv"),
        DiscoverItem("Stranger Things", 2016, "tv"),
        DiscoverItem("Severance", 2022, "tv"),
        DiscoverItem("Succession", 2018, "tv"),
        DiscoverItem("Dark", 2017, "tv"),
        DiscoverItem("Chernobyl", 2019, "tv"),
        DiscoverItem("Arcane", 2021, "tv"),
        DiscoverItem("The Bear", 2022, "tv"),
        DiscoverItem("Shogun", 2024, "tv"),
        DiscoverItem("Fallout", 2024, "tv"),
        DiscoverItem("The White Lotus", 2021, "tv"),
        DiscoverItem("Adolescence", 2025, "tv"),
        DiscoverItem("The Penguin", 2024, "tv")
    )

    private fun httpGet(url: String, timeoutMs: Int = 6000): String {
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = timeoutMs
            readTimeout = timeoutMs
            requestMethod = "GET"
            setRequestProperty("User-Agent", "PedroFlix/1.0")
            setRequestProperty("Accept", "application/json")
        }
        try {
            if (conn.responseCode !in 200..299) throw RuntimeException("HTTP ${conn.responseCode}")
            return conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        } finally {
            conn.disconnect()
        }
    }

    private fun mapCategory(cat: String, name: String): String {
        return when {
            cat.startsWith("1") -> "audio"
            cat == "202" || cat == "205" || cat == "208" -> "tv"
            cat == "201" || cat == "207" || cat == "209" || cat == "210" || cat == "211" || cat == "212" -> "movie"
            cat.startsWith("2") -> MediaUtils.inferCategory(name)
            else -> MediaUtils.inferCategory(name)
        }
    }

    private fun fetchTrending(): List<DiscoverItem> {
        val body = httpGet("https://apibay.org/precompiled/data_top100_recent.json")
        val arr = JSONArray(body)
        val seen = LinkedHashMap<String, DiscoverItem>()
        for (i in 0 until arr.length()) {
            val row = arr.optJSONObject(i) ?: continue
            if (row.optString("id") == "0") continue
            val catRaw = row.optString("category")
            if (catRaw.startsWith("5")) continue
            val hash = row.optString("info_hash")
            if (!Regex("^[a-fA-F0-9]{40}$").matches(hash)) continue
            val name = row.optString("name").trim()
            if (name.isEmpty()) continue
            val parsed = try { MediaUtils.parseReleaseName(name) } catch (e: Throwable) { ParsedRelease(name, null, null, null) }
            val title = parsed.title.ifBlank { name }.trim()
            if (title.isEmpty()) continue
            val cat = mapCategory(catRaw, name)
            if (cat !in setOf("movie", "tv", "anime", "audio")) continue
            val year = parsed.year
            val key = title.lowercase(Locale.US) + "|" + (year ?: "")
            val seeders = row.optString("seeders").toIntOrNull() ?: 0
            val item = DiscoverItem(title, year, cat, seeders, MediaUtils.detectLanguages(name))
            val prev = seen[key]
            if (prev == null || seeders > (prev.seeders ?: 0)) seen[key] = item
        }
        return seen.values.sortedByDescending { it.seeders ?: 0 }.take(20)
    }

    fun load(force: Boolean = false, callback: (List<DiscoverSection>) -> Unit) {
        val cached = cache
        if (!force && cached != null && System.currentTimeMillis() - cachedAt < 15 * 60 * 1000L) {
            main.post { callback(cached) }
            return
        }
        io.execute {
            val trending = try {
                fetchTrending().ifEmpty { fallbackTrending }
            } catch (e: Throwable) {
                cache?.firstOrNull()?.items ?: fallbackTrending
            }
            val sections = listOf(
                DiscoverSection("trending", "Tendencias", "Torrents populares ahora mismo", trending),
                DiscoverSection("new-movies", "Nuevas películas", "Estrenos recientes", newMovies),
                DiscoverSection("spanish-releases", "Estrenos en castellano", "Últimos estrenos en español", spanishReleases),
                DiscoverSection("popular-movies", "Películas populares", "Imprescindibles", popularMovies),
                DiscoverSection("popular-series", "Series populares", "Series que todo el mundo ve", popularSeries)
            )
            cache = sections
            cachedAt = System.currentTimeMillis()
            main.post { callback(sections) }
        }
    }
}
