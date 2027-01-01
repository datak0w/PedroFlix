package com.pedroflix.app

import android.content.Context
import android.content.SharedPreferences

object Prefs {
    private const val SETTINGS = "pedroflix_settings"
    private const val PROGRESS = "pedroflix_progress"
    private const val TV = "pedroflix_tv"

    val LANGUAGES: List<Pair<String, String>> = listOf(
        "spa" to "Español",
        "eng" to "Inglés",
        "fra" to "Francés",
        "deu" to "Alemán",
        "ita" to "Italiano",
        "por" to "Portugués",
        "rus" to "Ruso",
        "jpn" to "Japonés",
        "kor" to "Coreano",
        "zho" to "Chino",
        "ara" to "Árabe",
        "hin" to "Hindi",
        "tur" to "Turco",
        "pol" to "Polaco",
        "nld" to "Neerlandés",
        "swe" to "Sueco",
        "cat" to "Catalán",
        "lat" to "Español latino"
    )

    private var appCtx: Context? = null

    fun init(ctx: Context) {
        if (appCtx == null) appCtx = ctx.applicationContext
    }

    private fun settings(): SharedPreferences =
        appCtx!!.getSharedPreferences(SETTINGS, Context.MODE_PRIVATE)

    private fun progress(): SharedPreferences =
        appCtx!!.getSharedPreferences(PROGRESS, Context.MODE_PRIVATE)

    private fun tv(): SharedPreferences =
        appCtx!!.getSharedPreferences(TV, Context.MODE_PRIVATE)

    var audioLang: String
        get() = settings().getString("audioLang", "auto") ?: "auto"
        set(v) { settings().edit().putString("audioLang", v).apply() }

    var subtitleLang: String
        get() = settings().getString("subtitleLang", "off") ?: "off"
        set(v) { settings().edit().putString("subtitleLang", v).apply() }

    var autoResume: Boolean
        get() = settings().getBoolean("autoResume", true)
        set(v) { settings().edit().putBoolean("autoResume", v).apply() }

    var downloadLang: String
        get() = settings().getString("downloadLang", "all") ?: "all"
        set(v) { settings().edit().putString("downloadLang", v).apply() }

    fun languageLabel(code: String?): String {
        if (code == null || code.isEmpty() || code == "auto" || code == "off") return ""
        return LANGUAGES.firstOrNull { it.first == code }?.second ?: MediaUtils.languageLabel(code)
    }

    fun getProgress(hash: String, index: Int): Long {
        return progress().getLong("$hash:$index", 0L)
    }

    fun saveProgress(hash: String, index: Int, positionMs: Long) {
        if (hash.isBlank() || index < 0 || positionMs <= 1000L) return
        progress().edit().putLong("$hash:$index", positionMs).apply()
    }

    fun clearProgress(hash: String, index: Int) {
        progress().edit().remove("$hash:$index").apply()
    }

    fun clearAllProgress() {
        progress().edit().clear().apply()
    }

    fun saveTv(id: String, name: String, host: String, location: String, avTransport: String, rendering: String?, samsung: Boolean) {
        tv().edit()
            .putString("id", id)
            .putString("name", name)
            .putString("host", host)
            .putString("location", location)
            .putString("avTransport", avTransport)
            .putString("rendering", rendering)
            .putBoolean("samsung", samsung)
            .apply()
    }

    fun savedTv(): TvDevice? {
        val p = tv()
        val av = p.getString("avTransport", null) ?: return null
        val host = p.getString("host", null) ?: return null
        val location = p.getString("location", null) ?: return null
        return TvDevice(
            id = p.getString("id", "") ?: "",
            name = p.getString("name", host) ?: host,
            host = host,
            location = location,
            avTransport = av,
            renderingControl = p.getString("rendering", null),
            samsung = p.getBoolean("samsung", false)
        )
    }
}
