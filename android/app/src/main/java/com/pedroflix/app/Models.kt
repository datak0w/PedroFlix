package com.pedroflix.app

data class TorrentResult(
    val id: String,
    val provider: String,
    val name: String,
    val infoHash: String,
    val magnet: String,
    val size: Long,
    val seeders: Int,
    val leechers: Int,
    val category: String,
    val addedAt: Long? = null,
    val cleanTitle: String? = null,
    val year: Int? = null
)

data class ResultGroup(
    val key: String,
    val title: String,
    var year: Int?,
    var category: String,
    val releases: MutableList<TorrentResult> = mutableListOf(),
    var seeds: Int = 0,
    val languages: MutableSet<String> = linkedSetOf()
)

data class ParsedRelease(
    val title: String,
    val year: Int?,
    val season: Int?,
    val episode: Int?
)

data class TorrentFileInfo(
    val index: Int,
    val name: String,
    val path: String,
    val length: Long,
    val video: Boolean,
    val audio: Boolean,
    val subtitle: Boolean,
    val playable: Boolean,
    val sample: Boolean
)

data class DownloadRecord(
    val infoHash: String,
    var name: String,
    val magnet: String,
    var size: Long = 0,
    var category: String = "other",
    var provider: String = "manual",
    val addedAt: Long = System.currentTimeMillis(),
    var files: List<TorrentFileInfo> = emptyList(),
    var primaryFile: Int? = null,
    var paused: Boolean = false,
    var completed: Boolean = false,
    var cleanTitle: String? = null,
    var year: Int? = null,
    var streamOnly: Boolean = false
)

data class DownloadState(
    val record: DownloadRecord,
    val status: String,
    val progress: Float,
    val speed: Long,
    val peers: Int,
    val downloaded: Long,
    val error: String? = null
)

data class Artwork(
    val poster: String?,
    val title: String? = null,
    val year: Int? = null,
    val cast: String? = null
)
