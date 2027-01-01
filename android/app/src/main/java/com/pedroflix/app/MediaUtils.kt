package com.pedroflix.app

import java.net.URLEncoder
import java.text.Normalizer
import java.util.Locale
import kotlin.math.roundToLong

object MediaUtils {
    val TRACKERS = listOf(
        "udp://tracker.opentrackr.org:1337/announce",
        "udp://open.stealth.si:80/announce",
        "udp://exodus.desync.com:6969/announce",
        "udp://tracker.tiny-vps.com:6969/announce",
        "udp://9.rarbg.com:2810/announce",
        "udp://tracker.torrent.eu.org:451/announce",
        "udp://open.stealth.si:80/announce",
        "udp://tracker.torrent.eu.org:451/announce",
        "udp://tracker.dler.org:6969/announce",
        "udp://exodus.desync.com:6969/announce",
        "udp://open.demonii.com:1337/announce",
        "udp://tracker.openbittorrent.com:6969/announce",
        "https://tracker.moeblog.cn:443/announce",
        "http://tracker.opentrackr.org:1337/announce"
    )

    private val MAX_RELEASE_YEAR = 2028
    private val STRONG_TAGS = Regex(
        "^(2160p|4k|uhd|fhd|1080p|1080i|720p|576p|480p|bluray|blu-ray|bdrip|brrip|bdremux|remux|web-dl|webdl|webrip|web-rip|hdrip|hdtv|hdtvrip|dvdrip|dvdscr|hi-def|hidef|ultra-hd|ultrahd|ultra|hdts|hdcam|hdr|hdr10|hdr10\\+|dovi|dolbyvision|truehd|atmos|dts|dtshd|dts-hd|ddp5|dd5|ac3|eac3|x264|x265|h264|h265|h\\.264|h\\.265|hevc|avc|av1|10bit|8bit|proper|repack|rerip|remastered|extended|unrated|uncut|internal|limited)$",
        RegexOption.IGNORE_CASE
    )
    private val RESOLUTION = Regex("^\\d{3,4}[pi]$", RegexOption.IGNORE_CASE)
    private val VIDEO_EXTS = setOf("mp4", "m4v", "mkv", "avi", "mov", "webm", "wmv", "flv", "ts", "m2ts", "mpg", "mpeg", "ogv", "3gp", "vob")
    private val AUDIO_EXTS = setOf("mp3", "flac", "aac", "m4a", "ogg", "opus", "wav", "wma", "ac3", "dts")
    private val SUB_EXTS = setOf("srt", "vtt", "ass", "ssa", "sub", "idx")
    private val MEDIA_EXTS = VIDEO_EXTS + AUDIO_EXTS + setOf("iso", "zip", "rar")

    private val LANG_ALIASES = mapOf(
        "spa" to listOf("spa", "es", "esp", "spanish", "espanol", "español", "castellano", "castilian"),
        "eng" to listOf("eng", "en", "english", "ingles", "sdh"),
        "por" to listOf("por", "pt", "portuguese", "portugues", "pob", "brazilian"),
        "fra" to listOf("fra", "fre", "fr", "french", "frances"),
        "deu" to listOf("deu", "ger", "de", "german", "aleman"),
        "ita" to listOf("ita", "it", "italian", "italiano"),
        "jpn" to listOf("jpn", "ja", "japanese", "japones"),
        "kor" to listOf("kor", "ko", "korean", "coreano"),
        "rus" to listOf("rus", "ru", "russian", "ruso"),
        "ara" to listOf("ara", "ar", "arabic", "arabe"),
        "hin" to listOf("hin", "hi", "hindi"),
        "zho" to listOf("zho", "chi", "zh", "chinese", "chino", "mandarin", "cantonese"),
        "cat" to listOf("cat", "ca", "catalan"),
        "eus" to listOf("eus", "baq", "eu", "basque", "euskera", "vasco"),
        "glg" to listOf("glg", "gl", "galician", "gallego"),
        "lat" to listOf("lat", "latino", "latam", "latin spanish"),
        "nld" to listOf("nld", "dut", "nl", "dutch", "neerlandes", "holandes"),
        "swe" to listOf("swe", "sv", "swedish", "sueco"),
        "nor" to listOf("nor", "no", "norwegian", "noruego"),
        "dan" to listOf("dan", "da", "danish", "danes"),
        "fin" to listOf("fin", "fi", "finnish", "finlandes"),
        "ell" to listOf("ell", "gre", "el", "greek", "griego"),
        "heb" to listOf("heb", "he", "hebrew", "hebreo"),
        "tur" to listOf("tur", "tr", "turkish", "turco"),
        "pol" to listOf("pol", "pl", "polish", "polaco"),
        "ces" to listOf("ces", "cze", "cs", "czech", "checo"),
        "hun" to listOf("hun", "hu", "hungarian", "hungaro"),
        "ron" to listOf("ron", "rum", "ro", "romanian", "rumano"),
        "ukr" to listOf("ukr", "uk", "ukrainian", "ucraniano")
    )

    private val LANG_LABELS = mapOf(
        "spa" to "Español", "eng" to "Inglés", "por" to "Portugués", "fra" to "Francés",
        "deu" to "Alemán", "ita" to "Italiano", "jpn" to "Japonés", "kor" to "Coreano",
        "rus" to "Ruso", "ara" to "Árabe", "hin" to "Hindi", "zho" to "Chino",
        "cat" to "Catalán", "eus" to "Euskera", "glg" to "Gallego", "lat" to "Latino",
        "nld" to "Neerlandés", "swe" to "Sueco", "nor" to "Noruego", "dan" to "Danes",
        "fin" to "Finés", "ell" to "Griego", "heb" to "Hebreo", "tur" to "Turco",
        "pol" to "Polaco", "ces" to "Checo", "hun" to "Húngaro", "ron" to "Rumano",
        "ukr" to "Ucraniano", "mul" to "Varios idiomas", "und" to "Desconocido"
    )

    private val ALIAS_TO_CANON: Map<String, String> = buildMap {
        for ((canon, aliases) in LANG_ALIASES) for (a in aliases) put(a, canon)
    }

    fun buildMagnet(infoHash: String, name: String): String {
        val hash = infoHash.lowercase(Locale.US)
        val params = mutableListOf("xt=urn:btih:$hash")
        if (name.isNotBlank()) params.add("dn=" + URLEncoder.encode(name, "UTF-8"))
        for (tr in TRACKERS) params.add("tr=" + URLEncoder.encode(tr, "UTF-8"))
        return "magnet:?" + params.joinToString("&")
    }

    fun extractInfoHash(text: String?): String? {
        if (text.isNullOrBlank()) return null
        val m = Regex("xt=urn:btih:([a-fA-F0-9]{40}|[a-zA-Z2-7]{32})").find(text)
        if (m != null) return m.groupValues[1].lowercase(Locale.US)
        val t = text.trim()
        return if (Regex("^[a-fA-F0-9]{40}$").matches(t)) t.lowercase(Locale.US) else null
    }

    fun extOf(name: String): String {
        val base = name.substringAfterLast('/')
        val i = base.lastIndexOf('.')
        return if (i > 0) base.substring(i + 1).lowercase(Locale.US) else ""
    }

    fun isVideoFile(name: String) = extOf(name) in VIDEO_EXTS
    fun isAudioFile(name: String) = extOf(name) in AUDIO_EXTS
    fun isSubtitleFile(name: String) = extOf(name) in SUB_EXTS
    fun isPlayableFile(name: String) = isVideoFile(name) || isAudioFile(name)

    fun isSampleFile(name: String): Boolean {
        val base = name.substringAfterLast('/')
        return Regex("\\bsample\\b", RegexOption.IGNORE_CASE).containsMatchIn(base) ||
            Regex("^sample[-_.]", RegexOption.IGNORE_CASE).containsMatchIn(base)
    }

    private val LANG_FLAGS = mapOf(
        "spa" to "🇪🇸", "lat" to "🇲🇽", "eng" to "🇬🇧", "ita" to "🇮🇹", "fra" to "🇫🇷",
        "deu" to "🇩🇪", "por" to "🇵🇹", "rus" to "🇷🇺", "jpn" to "🇯🇵", "kor" to "🇰🇷",
        "zho" to "🇨🇳", "ara" to "🇸🇦", "hin" to "🇮🇳", "tur" to "🇹🇷", "pol" to "🇵🇱",
        "nld" to "🇳🇱", "swe" to "🇸🇪", "nor" to "🇳🇴", "dan" to "🇩🇰", "fin" to "🇫🇮",
        "ell" to "🇬🇷", "heb" to "🇮🇱", "ukr" to "🇺🇦", "cat" to "🏳️", "eus" to "🏳️",
        "glg" to "🏳️", "mul" to "🌐"
    )

    private val SHORT_LANG_CODES = mapOf(
        "es" to "spa", "en" to "eng", "it" to "ita", "fr" to "fra", "de" to "deu", "ge" to "deu",
        "pt" to "por", "ru" to "rus", "ja" to "jpn", "ko" to "kor", "zh" to "zho", "ar" to "ara",
        "hi" to "hin", "tr" to "tur", "pl" to "pol", "nl" to "nld", "sv" to "swe", "no" to "nor",
        "da" to "dan", "fi" to "fin", "el" to "ell", "he" to "heb", "uk" to "ukr", "ca" to "cat",
        "eu" to "eus", "gl" to "glg"
    )

    private val LANG_ORDER = LANG_ALIASES.keys.toList()

    fun detectLanguages(text: String): List<String> {
        if (text.isBlank()) return emptyList()
        val norm = Normalizer.normalize(text, Normalizer.Form.NFD)
            .replace(Regex("\\p{M}+"), "")
            .lowercase(Locale.US)
            .replace(Regex("[._\\-/\\\\\\[\\](){}|,+:;]+"), " ")
            .replace(Regex("\\s+"), " ")
            .trim()
        if (norm.isEmpty()) return emptyList()
        val tokens = norm.split(' ').filter { it.isNotEmpty() }
        val tokenSet = tokens.toSet()
        val found = LinkedHashSet<String>()
        for ((canon, aliases) in LANG_ALIASES) {
            for (a in aliases) {
                val alias = Normalizer.normalize(a, Normalizer.Form.NFD).replace(Regex("\\p{M}+"), "").lowercase(Locale.US)
                if (alias.contains(' ')) {
                    if (norm.contains(alias)) { found.add(canon); break }
                } else if (alias.length <= 2) {
                    val upper = Regex("(?:^|[^A-Za-z])" + alias.uppercase(Locale.US) + "(?:$|[^A-Za-z])").containsMatchIn(text)
                    val bracket = Regex("[\\[\\(._-]" + Regex.escape(alias) + "(?:[\\]\\)\\._-]|$)", RegexOption.IGNORE_CASE).containsMatchIn(text)
                    if (upper || bracket) { found.add(canon); break }
                } else if (tokenSet.contains(alias)) {
                    found.add(canon); break
                }
            }
        }
        val shortTokens = Regex("[A-Za-z]+").findAll(text).map { it.value }.filter { it.length == 2 && SHORT_LANG_CODES.containsKey(it.lowercase(Locale.US)) && (it == it.uppercase(Locale.US) || Regex("^[A-Z][a-z]$").matches(it)) }.toList()
        if (shortTokens.size >= 2) {
            for (t in shortTokens) SHORT_LANG_CODES[t.lowercase(Locale.US)]?.let { found.add(it) }
        }
        if (!found.isEmpty()) {
            if (Regex("\\b(latino|latam|latin spanish)\\b", RegexOption.IGNORE_CASE).containsMatchIn(norm)) found.add("lat")
            if (found.size > 1) found.remove("lat").also { if (norm.contains("latino") || norm.contains("latam")) found.add("lat") }
        } else if (Regex("\\b(multi|multilenguaje|dual)\\b", RegexOption.IGNORE_CASE).containsMatchIn(norm)) {
            found.add("mul")
        }
        return LANG_ORDER.filter { found.contains(it) }
    }

    fun flagForLanguage(code: String): String = LANG_FLAGS[code] ?: ""
    fun flagsForLanguages(codes: List<String>, fallback: Boolean = true): String {
        val flags = codes.mapNotNull { LANG_FLAGS[it] }
        return if (flags.isEmpty()) { if (fallback) "🌐" else "" } else flags.joinToString(" ")
    }

    fun normalizeTitleKey(value: String): String {
        val norm = Normalizer.normalize(value, Normalizer.Form.NFD).replace(Regex("\\p{M}+"), "")
        return norm.lowercase(Locale.US)
            .replace("&", " and ")
            .replace(Regex("[^a-z0-9]+"), " ")
            .trim()
    }

    private fun plausibleYear(token: String): Boolean {
        if (!Regex("^(19|20)\\d{2}$").matches(token)) return false
        val y = token.toIntOrNull() ?: return false
        return y in 1900..MAX_RELEASE_YEAR
    }

    private fun cleanToken(i: Int, tokens: List<String>): String {
        val t = tokens.getOrNull(i) ?: return ""
        return t.replace(Regex("^[-–—]+|[-–—]+$"), "").replace(Regex("[,;:!?]+$"), "")
    }

    private fun isStrongTag(i: Int, tokens: List<String>): Boolean {
        val clean = cleanToken(i, tokens)
        if (clean.isEmpty()) return false
        if (STRONG_TAGS.matches(clean) || RESOLUTION.matches(clean)) return true
        if (clean.equals("web", true) && i + 1 < tokens.size && Regex("^(dl|rip)$", RegexOption.IGNORE_CASE).matches(tokens[i + 1])) return true
        if (clean.equals("blu", true) && i + 1 < tokens.size && tokens[i + 1].equals("ray", true)) return true
        return false
    }

    fun parseReleaseName(rawName: String): ParsedRelease {
        val raw = rawName.trim()
        if (raw.isEmpty()) return ParsedRelease("", null, null, null)
        var s = raw
        val dot = s.lastIndexOf('.')
        if (dot > 0 && s.substring(dot + 1).lowercase(Locale.US) in MEDIA_EXTS) s = s.substring(0, dot)
        s = s.replace(Regex("\\s*\\[[0-9a-fA-F]{8,}]\\s*$"), "")
        s = s.replace(Regex("^(?:https?://\\S+|www\\.[^\\s]+)\\s*[-–—:|]*\\s*", RegexOption.IGNORE_CASE), "")
        s = s.replace(Regex("^(?:\\[[^\\]]+\\]\\s*)+"), "")

        val work = s.replace(Regex("\\[([^\\]]*)\\]|\\(([^)]*)\\)|\\{([^}]*)\\}")) { m ->
            val inner = (m.groupValues[1].ifEmpty { m.groupValues[2].ifEmpty { m.groupValues[3] } }).trim()
            if (plausibleYear(inner)) " $inner " else " "
        }.replace(Regex("[_.]+"), " ").replace(Regex("\\s+"), " ").trim()

        val tokens = work.split(' ').filter { it.isNotBlank() }
        if (tokens.isEmpty()) return ParsedRelease(raw, null, null, null)

        var firstTagIdx = tokens.size
        for (i in 1 until tokens.size) {
            if (isStrongTag(i, tokens)) { firstTagIdx = i; break }
        }

        var season: Int? = null
        var episode: Int? = null
        var tvCut = -1
        var i = 1
        while (i < firstTagIdx) {
            val t = tokens[i]
            val se = Regex("^S(\\d{1,2})(?:E(\\d{1,3}))?$", RegexOption.IGNORE_CASE).find(t)
            if (se != null) {
                season = se.groupValues[1].toIntOrNull()
                episode = se.groupValues[2].toIntOrNull()
                tvCut = i
                break
            }
            val nx = Regex("^(\\d{1,2})x(\\d{1,3})$", RegexOption.IGNORE_CASE).find(t)
            if (nx != null) {
                season = nx.groupValues[1].toIntOrNull()
                episode = nx.groupValues[2].toIntOrNull()
                tvCut = i
                break
            }
            if (t.equals("season", true) || t.equals("temporada", true)) {
                season = tokens.getOrNull(i + 1)?.toIntOrNull()
                tvCut = i
                break
            }
            if ((t == "-" || t == "–" || t == "—") && Regex("^\\d{1,3}(v\\d)?$", RegexOption.IGNORE_CASE).matches(tokens.getOrNull(i + 1) ?: "")) {
                episode = (tokens[i + 1].replace(Regex("v\\d+$", RegexOption.IGNORE_CASE), "")).toIntOrNull()
                tvCut = i
                break
            }
            i++
        }

        var year: Int? = null
        var cut = tokens.size

        if (tvCut > 0) {
            cut = tvCut
            for (j in tvCut - 1 downTo 1) {
                val t = cleanToken(j, tokens)
                if (plausibleYear(t)) { year = t.toInt(); break }
            }
        } else {
            val tagCut = firstTagIdx
            if (tagCut in 1 until tokens.size) {
                cut = tagCut
                val candidate = cleanToken(tagCut - 1, tokens)
                if (plausibleYear(candidate)) {
                    year = candidate.toInt()
                    cut = tagCut - 1
                } else {
                    for (j in tagCut - 2 downTo 1) {
                        if (tagCut - j > 2) break
                        val t = cleanToken(j, tokens)
                        if (plausibleYear(t)) { year = t.toInt(); cut = j; break }
                    }
                }
            } else if (tokens.size > 1) {
                val last = cleanToken(tokens.size - 1, tokens)
                if (plausibleYear(last)) {
                    year = last.toInt()
                    cut = tokens.size - 1
                }
            }
            if (cut == tokens.size && year == null) {
                // año seguido solo de etiquetas
                for (j in tokens.size - 2 downTo 1) {
                    val t = cleanToken(j, tokens)
                    if (!plausibleYear(t)) continue
                    var onlyTags = true
                    for (k in j + 1 until tokens.size) {
                        if (!isStrongTag(k, tokens)) { onlyTags = false; break }
                    }
                    if (onlyTags) { year = t.toInt(); cut = j; break }
                }
            }
            if (cut == tokens.size && year == null) {
                for (j in 1 until tokens.size) {
                    val t = cleanToken(j, tokens)
                    if (plausibleYear(t)) { year = t.toInt(); cut = j; break }
                }
            }
        }

        var title = tokens.take(cut).joinToString(" ")
            .replace(Regex("[\\[({]+$"), "")
            .replace(Regex("[)\\]},;:!?]+$"), "")
            .replace(Regex("^[-–—|:\\s]+|[-–—|:\\s]+$"), "")
            .replace(Regex("\\s+"), " ")
            .trim()
        if (title.isEmpty()) title = raw.replace(Regex("\\.[a-zA-Z0-9]{2,4}$"), "").replace(Regex("[._]+"), " ").trim()
        return ParsedRelease(title, year, season, episode)
    }

    fun inferCategory(name: String, fallback: String = "other"): String {
        val n = name
        if (Regex("anime|\\[(?:subsplease|horriblesubs|erai-raws|nyaasi)]", RegexOption.IGNORE_CASE).containsMatchIn(n)) return "anime"
        if (Regex("\\bS\\d{1,2}\\s?E\\d{1,3}\\b", RegexOption.IGNORE_CASE).containsMatchIn(n) ||
            Regex("\\bS\\d{1,2}(?:E\\d{1,3})?(?:\\s|$|\\.|\\[)", RegexOption.IGNORE_CASE).containsMatchIn(n) ||
            Regex("\\b(?:season|temporada)\\s*\\d+", RegexOption.IGNORE_CASE).containsMatchIn(n)) return "tv"
        if (Regex("\\.(mp3|flac|aac|m4a|ogg|opus|wav)$", RegexOption.IGNORE_CASE).containsMatchIn(n)) return "audio"
        if (Regex("\\.(srt|vtt|ass)$", RegexOption.IGNORE_CASE).containsMatchIn(n)) return "other"
        val hasYear = Regex("\\b(19|20)\\d{2}\\b").containsMatchIn(n)
        val hasQuality = Regex("\\b(1080p|720p|2160p|4k|bluray|blu-ray|web-?dl|webrip|hdrip|dvdrip|brrip|remux|x264|x265|hevc|hdtv)\\b", RegexOption.IGNORE_CASE).containsMatchIn(n)
        if (hasYear && hasQuality) return "movie"
        if (hasQuality) return if (Regex("S\\d{1,2}", RegexOption.IGNORE_CASE).containsMatchIn(n)) "tv" else if (fallback == "other") "movie" else fallback
        return fallback
    }

    fun normalizeLang(code: String?): String {
        if (code.isNullOrBlank()) return ""
        val c = code.trim().lowercase(Locale.US)
        return ALIAS_TO_CANON[c] ?: c
    }

    fun languageLabel(code: String?): String {
        val canon = normalizeLang(code)
        if (canon.isEmpty()) return "Desconocido"
        return LANG_LABELS[canon] ?: canon.uppercase(Locale.US)
    }

    fun guessSubtitleLanguage(fileName: String): Pair<String?, Boolean> {
        val base = fileName.replace(Regex("\\.[a-zA-Z0-9]{2,4}$"), "")
        val normalized = Normalizer.normalize(base, Normalizer.Form.NFD).replace(Regex("\\p{M}+"), "")
        val forced = Regex("\\b(forced|forzad[oa]s?|signs|songs)\\b", RegexOption.IGNORE_CASE).containsMatchIn(base)
        val tokens = normalized.lowercase(Locale.US).split(Regex("[^a-z]+")).filter { it.isNotBlank() }
            .filter { it !in setOf("srt", "vtt", "ass", "ssa", "sub", "txt", "forced", "forzados", "forzadas", "sdh", "cc", "subs", "subtitle", "subtitles", "full", "complete") }
        for (i in tokens.indices.reversed()) {
            val token = tokens[i]
            val canon = ALIAS_TO_CANON[token] ?: continue
            if (canon == "und" || canon == "mul") continue
            if (token.length <= 2) {
                if (i == 0) continue
                if (i < tokens.size - 2) continue
            }
            return canon to forced
        }
        return null to forced
    }

    fun parseBytes(value: String?): Long {
        if (value.isNullOrBlank()) return 0
        val v = value.trim()
        v.toLongOrNull()?.let { return it }
        val m = Regex("^([\\d.,]+)\\s*([KMGT]?i?B)?$", RegexOption.IGNORE_CASE).find(v) ?: return 0
        val n = m.groupValues[1].replace(',', '.').toDoubleOrNull() ?: return 0
        val unit = m.groupValues[2].uppercase(Locale.US).ifEmpty { "B" }
        val mult = when (unit) {
            "KB" -> 1e3
            "KIB" -> 1024.0
            "MB" -> 1e6
            "MIB" -> 1024.0 * 1024
            "GB" -> 1e9
            "GIB" -> 1024.0 * 1024 * 1024
            "TB" -> 1e12
            "TIB" -> 1024.0 * 1024 * 1024 * 1024
            else -> 1.0
        }
        return (n * mult).roundToLong()
    }

    fun mimeFor(name: String): String = when (extOf(name)) {
        "mp4", "m4v" -> "video/mp4"
        "webm" -> "video/webm"
        "mkv" -> "video/x-matroska"
        "avi" -> "video/x-msvideo"
        "mov" -> "video/quicktime"
        "wmv" -> "video/x-ms-wmv"
        "flv" -> "video/x-flv"
        "ts", "m2ts" -> "video/mp2t"
        "mpg", "mpeg" -> "video/mpeg"
        "ogv" -> "video/ogg"
        "3gp" -> "video/3gpp"
        "mp3" -> "audio/mpeg"
        "flac" -> "audio/flac"
        "aac" -> "audio/aac"
        "m4a" -> "audio/mp4"
        "ogg", "opus" -> "audio/ogg"
        "wav" -> "audio/wav"
        else -> "video/mp4"
    }

    fun subtitleMimeFor(name: String): String? = when (extOf(name)) {
        "srt" -> "application/x-subrip"
        "vtt" -> "text/vtt"
        "ass", "ssa" -> "text/x-ssa"
        else -> null
    }

    fun formatBytes(bytes: Long): String {
        if (bytes <= 0) return "0 B"
        val units = arrayOf("B", "KB", "MB", "GB", "TB")
        val digitGroups = (Math.log10(bytes.toDouble()) / Math.log10(1024.0)).toInt().coerceIn(0, units.size - 1)
        val value = bytes / Math.pow(1024.0, digitGroups.toDouble())
        return if (digitGroups == 0) "${value.toInt()} B" else String.format(Locale.US, "%.1f %s", value, units[digitGroups])
    }

    fun formatSpeed(bytesPerSec: Long): String = if (bytesPerSec <= 0) "0 B/s" else formatBytes(bytesPerSec) + "/s"

    fun categoryLabel(category: String): String = when (category) {
        "movie" -> "Películas"
        "tv" -> "Series"
        "anime" -> "Anime"
        "audio" -> "Audio"
        else -> "Otros"
    }
}
