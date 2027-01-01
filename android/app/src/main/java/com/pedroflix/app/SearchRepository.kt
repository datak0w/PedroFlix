package com.pedroflix.app

import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.Locale
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

object SearchRepository {
    private val io = Executors.newFixedThreadPool(6)
    private val main = Handler(Looper.getMainLooper())

    private val CATEGORY_PRIORITY = mapOf("movie" to 4, "anime" to 3, "tv" to 2, "audio" to 1, "other" to 0)

    fun search(query: String, langOverride: String? = null, callback: (groups: List<ResultGroup>, errors: List<String>) -> Unit) {
        val q = query.trim()
        if (q.isEmpty()) {
            callback(emptyList(), emptyList())
            return
        }
        io.execute {
            val errors = java.util.Collections.synchronizedList(mutableListOf<String>())
            val merged = HashMap<String, TorrentResult>()
            val lock = Any()
            val latch = CountDownLatch(3)
            fun submit(name: String, block: () -> List<TorrentResult>) {
                io.execute {
                    try {
                        val list = block()
                        synchronized(lock) {
                            for (r in list) {
                                val existing = merged[r.infoHash]
                                if (existing == null || r.seeders > existing.seeders) merged[r.infoHash] = r
                            }
                        }
                    } catch (e: Exception) {
                        errors.add(name)
                    } finally {
                        latch.countDown()
                    }
                }
            }
            submit("apibay") { fetchApibay(q) }
            submit("torrents-csv") { fetchTorrentsCsv(q) }
            submit("nyaa") { fetchNyaa(q) }
            latch.await(15, TimeUnit.SECONDS)
            val grouped = groupResults(synchronized(lock) { merged.values.toList().take(160) }, langOverride)
            main.post { callback(grouped, errors.toList()) }
        }
    }

    private fun httpGet(url: String, timeoutMs: Int = 9000): String {
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = timeoutMs
            readTimeout = timeoutMs
            requestMethod = "GET"
            setRequestProperty("User-Agent", "PedroFlix/1.0")
            setRequestProperty("Accept", "*/*")
            instanceFollowRedirects = true
        }
        try {
            val code = conn.responseCode
            if (code !in 200..299) throw RuntimeException("HTTP $code")
            val sb = StringBuilder()
            BufferedReader(InputStreamReader(conn.inputStream, Charsets.UTF_8)).use { reader ->
                var line = reader.readLine()
                while (line != null) {
                    sb.append(line).append('\n')
                    line = reader.readLine()
                }
            }
            return sb.toString()
        } finally {
            conn.disconnect()
        }
    }

    private fun fetchApibay(query: String): List<TorrentResult> {
        val url = "https://apibay.org/q.php?q=" + URLEncoder.encode(query, "UTF-8") + "&cat=0"
        val arr = JSONArray(httpGet(url))
        val out = ArrayList<TorrentResult>()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            if (o.optString("id") == "0") continue
            val hash = o.optString("info_hash").lowercase(Locale.US)
            if (!Regex("^[a-f0-9]{40}$").matches(hash)) continue
            val catRaw = o.optString("category")
            if (catRaw.startsWith("5")) continue
            val name = o.optString("name").trim()
            if (name.isEmpty()) continue
            out.add(
                TorrentResult(
                    id = "apibay:$hash",
                    provider = "apibay",
                    name = name,
                    infoHash = hash,
                    magnet = MediaUtils.buildMagnet(hash, name),
                    size = o.optString("size").toLongOrNull() ?: 0L,
                    seeders = o.optString("seeders").toIntOrNull() ?: 0,
                    leechers = o.optString("leechers").toIntOrNull() ?: 0,
                    category = mapApibayCategory(catRaw, name),
                    addedAt = (o.optString("added").toLongOrNull() ?: 0L) * 1000L
                )
            )
        }
        return out
    }

    private fun mapApibayCategory(cat: String, name: String): String = when {
        cat.startsWith("1") -> "audio"
        cat == "202" || cat == "205" || cat == "208" -> "tv"
        cat == "201" || cat == "207" || cat == "209" || cat == "210" || cat == "211" || cat == "212" -> "movie"
        cat.startsWith("2") -> MediaUtils.inferCategory(name, "movie")
        cat.startsWith("3") || cat.startsWith("4") -> "other"
        else -> MediaUtils.inferCategory(name, "other")
    }

    private fun fetchTorrentsCsv(query: String): List<TorrentResult> {
        val url = "https://torrents-csv.com/service/search?q=" + URLEncoder.encode(query, "UTF-8")
        val root = JSONObject(httpGet(url))
        val arr = root.optJSONArray("torrents") ?: return emptyList()
        val out = ArrayList<TorrentResult>()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            val hash = (o.optString("infohash").ifEmpty { o.optString("info_hash") }).lowercase(Locale.US)
            if (!Regex("^[a-f0-9]{40}$").matches(hash)) continue
            val name = o.optString("name").trim()
            if (name.isEmpty()) continue
            out.add(
                TorrentResult(
                    id = "torrentscsv:$hash",
                    provider = "torrents-csv",
                    name = name,
                    infoHash = hash,
                    magnet = MediaUtils.buildMagnet(hash, name),
                    size = o.optLong("size_bytes", o.optLong("size", 0L)),
                    seeders = o.optInt("seeders", 0),
                    leechers = o.optInt("leechers", 0),
                    category = MediaUtils.inferCategory(name, "other"),
                    addedAt = if (o.has("created_unix")) o.optLong("created_unix") * 1000L else null
                )
            )
        }
        return out
    }

    private fun fetchNyaa(query: String): List<TorrentResult> {
        val url = "https://nyaa.si/?page=rss&q=" + URLEncoder.encode(query, "UTF-8") + "&c=0_0&f=0&s=seeders&o=desc"
        val xml = httpGet(url)
        val out = ArrayList<TorrentResult>()
        val itemRegex = Regex("<item>([\\s\\S]*?)</item>")
        for (m in itemRegex.findAll(xml)) {
            val item = m.groupValues[1]
            fun tag(name: String): String {
                val r = Regex("<$name>([\\s\\S]*?)</$name>").find(item) ?: return ""
                return unescapeXml(r.groupValues[1].trim())
            }
            val name = tag("title")
            val hash = tag("nyaa:infoHash").lowercase(Locale.US)
            if (name.isEmpty() || !Regex("^[a-f0-9]{40}$").matches(hash)) continue
            val catId = tag("nyaa:categoryId")
            val catLabel = tag("nyaa:category")
            val category = when {
                catId.startsWith("1") -> "anime"
                catId.startsWith("2") -> "audio"
                catId.startsWith("4") -> MediaUtils.inferCategory(name, "movie")
                else -> "other"
            }
            out.add(
                TorrentResult(
                    id = "nyaa:$hash",
                    provider = "nyaa",
                    name = name,
                    infoHash = hash,
                    magnet = MediaUtils.buildMagnet(hash, name),
                    size = MediaUtils.parseBytes(tag("nyaa:size")),
                    seeders = tag("nyaa:seeders").toIntOrNull() ?: 0,
                    leechers = tag("nyaa:leechers").toIntOrNull() ?: 0,
                    category = category,
                    addedAt = null
                )
            )
        }
        return out
    }

    private fun unescapeXml(value: String): String {
        var s = value
            .replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"")
            .replace("&apos;", "'").replace("&#39;", "'").replace("&amp;", "&")
        s = Regex("&#(\\d+);").replace(s) { m -> (m.groupValues[1].toIntOrNull()?.toChar() ?: ' ').toString() }
        return s
    }

    private fun groupResults(rawList: List<TorrentResult>, langOverride: String? = null): List<ResultGroup> {
        if (rawList.isEmpty()) return emptyList()
        val langFilter = langOverride ?: Prefs.downloadLang
        var source = rawList
        if (langFilter != "all") {
            val matches = { r: TorrentResult, allowUntagged: Boolean ->
                val ls = MediaUtils.detectLanguages(r.name)
                ls.contains(langFilter) || ls.contains("mul") ||
                    (langFilter == "spa" && ls.contains("lat")) ||
                    (allowUntagged && ls.isEmpty())
            }
            var filtered = source.filter { matches(it, langFilter == "eng") }
            if (filtered.isEmpty()) filtered = source.filter { MediaUtils.detectLanguages(it.name).isEmpty() }
            source = filtered
        }
        val prepared = ArrayList<TorrentResult>(source.size)
        for (r in source) {
            val parsed = try { MediaUtils.parseReleaseName(r.name) } catch (e: Throwable) { ParsedRelease(r.name, null, null, null) }
            val clean = parsed.title.ifBlank { r.name }
            prepared.add(r.copy(cleanTitle = clean, year = parsed.year))
        }
        fun splitId(r: TorrentResult): Pair<String, String> {
            val titleKey = MediaUtils.normalizeTitleKey(r.cleanTitle ?: r.name)
            val yearKey = if (r.category == "tv" || r.category == "anime") "" else (r.year?.toString() ?: "")
            return titleKey to yearKey
        }
        val titleYears = HashMap<String, MutableSet<String>>()
        for (r in prepared) {
            val (titleKey, yearKey) = splitId(r)
            if (yearKey.isEmpty()) continue
            titleYears.getOrPut(titleKey) { mutableSetOf() }.add(yearKey)
        }
        val groups = LinkedHashMap<String, ResultGroup>()
        for (r in prepared) {
            val (titleKey, yearKey) = splitId(r)
            var effectiveYear = yearKey
            if (effectiveYear.isEmpty()) {
                val years = titleYears[titleKey]
                if (years != null && years.size == 1) effectiveYear = years.first()
            }
            val key = "$titleKey|$effectiveYear"
            val group = groups.getOrPut(key) {
                ResultGroup(
                    key = key,
                    title = r.cleanTitle ?: r.name,
                    year = r.year ?: effectiveYear.toIntOrNull(),
                    category = r.category
                )
            }
            group.releases.add(r)
            group.languages.addAll(MediaUtils.detectLanguages(r.name))
            group.seeds = maxOf(group.seeds, r.seeders)
            if (group.year == null && r.year != null) group.year = r.year
            if ((CATEGORY_PRIORITY[r.category] ?: 0) > (CATEGORY_PRIORITY[group.category] ?: 0)) group.category = r.category
        }
        val list = groups.values.toList()
        for (g in list) {
            g.releases.sortWith(compareByDescending<TorrentResult> { it.seeders }.thenByDescending { it.size })
        }
        return list.sortedWith(
            compareByDescending<ResultGroup> { CATEGORY_PRIORITY[it.category] ?: 0 }
                .thenByDescending { it.seeds }
        )
    }
}
