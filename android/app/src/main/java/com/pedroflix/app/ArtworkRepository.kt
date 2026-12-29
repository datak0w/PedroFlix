package com.pedroflix.app

import android.os.Handler
import android.os.Looper
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors

object ArtworkRepository {
    private val cache = ConcurrentHashMap<String, Artwork>()
    private val pending = ConcurrentHashMap<String, MutableList<(Artwork?) -> Unit>>()
    private val io = Executors.newFixedThreadPool(3)
    private val main = Handler(Looper.getMainLooper())

    private val NOT_FOUND = Artwork(null, null, null, null)

    fun get(title: String, year: Int?, category: String, callback: (Artwork?) -> Unit) {
        val clean = title.trim()
        if (clean.isEmpty()) {
            main.post { callback(null) }
            return
        }
        val cat = if (category in setOf("movie", "tv", "anime", "audio")) category else "other"
        val key = "$cat|${MediaUtils.normalizeTitleKey(clean)}|${year ?: ""}"
        val cached = cache[key]
        if (cached != null) {
            main.post { callback(if (cached.poster == null) null else cached) }
            return
        }
        val first = synchronized(pending) {
            val list = pending[key]
            if (list != null) {
                list.add(callback)
                false
            } else {
                pending[key] = mutableListOf(callback)
                true
            }
        }
        if (!first) return
        io.execute {
            val art = try { fetch(clean, year, cat) } catch (e: Exception) { null } ?: NOT_FOUND
            cache[key] = art
            val callbacks = synchronized(pending) { pending.remove(key) ?: emptyList() }
            main.post {
                val result = if (art.poster == null) null else art
                for (cb in callbacks) cb(result)
            }
        }
    }

    private fun fetch(title: String, year: Int?, category: String): Artwork? {
        val queries = ArrayList<String>()
        if (year != null) queries.add("$title $year")
        if (queries.none { it == title }) queries.add(title)
        for (query in queries) {
            val url = "https://v3.sg.media-imdb.com/suggestion/x/" + URLEncoder.encode(query, "UTF-8") + ".json?includeVideos=0"
            val body = httpGet(url) ?: continue
            val arr = JSONObject(body).optJSONArray("d") ?: continue
            var best: JSONObject? = null
            var bestScore = -1
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val l = o.optString("l")
                val img = o.optJSONObject("i")?.optString("imageUrl") ?: continue
                if (l.isBlank() || img.isBlank()) continue
                val base = titleSimilarity(l, title)
                if (base <= 0) continue
                var score = base
                val y = if (o.has("y") && !o.isNull("y")) o.optInt("y") else null
                if (year != null && y != null) {
                    val diff = Math.abs(y - year)
                    score += when {
                        diff == 0 -> 30
                        diff <= 1 -> 16
                        diff > 2 -> -12
                        else -> 0
                    }
                }
                val type = o.optString("q")
                score += when (category) {
                    "tv" -> if (type.contains("TV", true)) 12 else -6
                    "movie" -> when {
                        type.contains("feature", true) -> 8
                        type.contains("tv movie", true) || type.contains("short", true) || type.contains("video", true) -> 2
                        else -> -2
                    }
                    "anime" -> if (type.contains("TV", true) || type.contains("feature", true) || type.contains("short", true)) 6 else 0
                    else -> 0
                }
                if (score > bestScore) {
                    bestScore = score
                    best = o
                }
            }
            val chosen = best
            if (chosen != null && bestScore >= 10) {
                val poster = upgradeImdbImage(chosen.optJSONObject("i")?.optString("imageUrl"))
                val y = if (chosen.has("y") && !chosen.isNull("y")) chosen.optInt("y") else null
                return Artwork(poster, chosen.optString("l"), y, chosen.optString("s").ifBlank { null })
            }
        }
        return null
    }

    private fun titleSimilarity(candidate: String, wanted: String): Int {
        val a = MediaUtils.normalizeTitleKey(candidate)
        val b = MediaUtils.normalizeTitleKey(wanted)
        if (a.isEmpty() || b.isEmpty()) return 0
        if (a == b) return 50
        if (a.startsWith("$b ") || a.startsWith(b)) return 28
        if (b.startsWith("$a ")) return 20
        if (a.contains(b)) return 18
        if (b.contains(a)) return 10
        var prefix = 0
        while (prefix < a.length && prefix < b.length && a[prefix] == b[prefix]) prefix++
        if (prefix >= 6 && prefix.toDouble() / minOf(a.length, b.length) >= 0.7) return 22
        return 0
    }

    private fun upgradeImdbImage(url: String?): String? {
        if (url.isNullOrBlank()) return null
        if (!url.contains("._V1_")) return url
        return url.replace(Regex("\\._V1_.*?\\.(jpe?g|png|webp)$", RegexOption.IGNORE_CASE), "._V1_QL75_UX500_.$1")
    }

    private fun httpGet(url: String): String? {
        var conn: HttpURLConnection? = null
        try {
            conn = (URL(url).openConnection() as HttpURLConnection).apply {
                connectTimeout = 6000
                readTimeout = 6000
                setRequestProperty("User-Agent", "PedroFlix/1.0")
                instanceFollowRedirects = true
            }
            if (conn.responseCode !in 200..299) return null
            val sb = StringBuilder()
            BufferedReader(InputStreamReader(conn.inputStream, Charsets.UTF_8)).use { r ->
                var line = r.readLine()
                while (line != null) { sb.append(line).append('\n'); line = r.readLine() }
            }
            return sb.toString()
        } catch (e: Exception) {
            return null
        } finally {
            conn?.disconnect()
        }
    }
}
