package com.pedroflix.app

import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject
import org.libtorrent4j.Priority
import org.libtorrent4j.SessionManager
import org.libtorrent4j.Sha1Hash
import org.libtorrent4j.TorrentHandle
import org.libtorrent4j.TorrentInfo
import org.libtorrent4j.TorrentStatus
import org.libtorrent4j.swig.torrent_flags_t
import java.io.File
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.Executors

object TorrentEngine {
    private const val TAG = "TorrentEngine"
    private const val PREFS = "pedroflix"

    private var appContext: Context? = null
    private var prefs: SharedPreferences? = null
    private var session: SessionManager? = null

    private val lock = Any()
    private val records = LinkedHashMap<String, DownloadRecord>()
    private val states = LinkedHashMap<String, DownloadState>()
    private val pausedApplied = HashSet<String>()
    private val listeners = CopyOnWriteArrayList<(List<DownloadState>) -> Unit>()
    private val main = Handler(Looper.getMainLooper())
    private val io = Executors.newSingleThreadExecutor()

    @Volatile
    private var running = false
    @Volatile
    private var initialized = false
    private var serviceStarted = false
    private var pollThread: Thread? = null

    lateinit var saveDir: File
        private set
    var storageLabel: String = "Almacenamiento interno"
        private set

    fun init(context: Context) {
        if (initialized) return
        synchronized(this) {
            if (initialized) return
            initialized = true
            val ctx = context.applicationContext
            appContext = ctx
            prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            saveDir = chooseSaveDir(ctx)
            loadRecords()
            startSession()
            running = true
            pollThread = Thread({ pollLoop() }, "PedroFlix-Poll").apply {
                isDaemon = true
                start()
            }
        }
    }

    private fun chooseSaveDir(ctx: Context): File {
        val dirs = try { ctx.getExternalFilesDirs(null).filterNotNull() } catch (e: Throwable) { emptyList() }
        for (i in 1 until dirs.size) {
            val cand = File(dirs[i], "downloads")
            if (usableDir(cand)) {
                storageLabel = "Tarjeta SD"
                return cand
            }
        }
        val dir = File(ctx.filesDir, "downloads")
        try { dir.mkdirs() } catch (_: Throwable) {}
        storageLabel = "Almacenamiento interno"
        return dir
    }

    private fun usableDir(dir: File): Boolean {
        return try {
            if (!dir.exists() && !dir.mkdirs()) return false
            if (dir.usableSpace < 50L * 1024 * 1024) return false
            val test = File(dir, ".pf_write_test")
            test.writeText("ok")
            test.delete()
            true
        } catch (e: Throwable) {
            false
        }
    }

    fun storageSummary(): String {
        val free = try { saveDir.usableSpace } catch (e: Throwable) { 0L }
        return "$storageLabel · ${MediaUtils.formatBytes(free)} libres"
    }

    private fun deleteFilesFor(rec: DownloadRecord) {
        val root = saveDir.canonicalPath + File.separator
        for (f in rec.files) safeDelete(File(saveDir, f.path), root)
        safeDelete(File(saveDir, rec.name), root)
    }

    private fun startSession() {
        val s: SessionManager = try {
            SessionManager()
        } catch (e: Throwable) {
            Log.e(TAG, "libtorrent4j no está disponible en este dispositivo", e)
            return
        }
        try {
            s.start()
            try { s.maxActiveDownloads(10); s.maxActiveSeeds(10); s.maxConnections(200); s.maxPeers(80) } catch (_: Throwable) {}
        } catch (e: Throwable) {
            Log.e(TAG, "No se pudo iniciar libtorrent", e)
        }
        session = s
        var handle = 0
        for (rec in synchronized(lock) { records.values.toList() }) {
            val delay = handle * 450L
            handle++
            io.execute {
                if (delay > 0) try { Thread.sleep(delay) } catch (_: InterruptedException) {}
                try {
                    s.download(rec.magnet, saveDir, torrent_flags_t())
                } catch (e: Throwable) {
                    Log.e(TAG, "No se pudo añadir ${rec.infoHash}", e)
                }
            }
        }
    }

    fun addTorrent(result: TorrentResult, streamOnly: Boolean = false): DownloadRecord {
        val existing = synchronized(lock) { records[result.infoHash] }
        if (existing != null) {
            if (!streamOnly && existing.streamOnly) {
                existing.streamOnly = false
                val h = getHandle(existing.infoHash)
                if (h != null && h.isValid) {
                    for (f in existing.files) {
                        try { h.filePriority(f.index, Priority.DEFAULT) } catch (_: Throwable) {}
                    }
                }
                synchronized(lock) { saveRecordsLocked() }
                notifyListeners()
            }
            return existing
        }
        val parsed = MediaUtils.parseReleaseName(result.name)
        val rec = DownloadRecord(
            infoHash = result.infoHash,
            name = result.name,
            magnet = result.magnet,
            size = result.size,
            category = result.category,
            provider = result.provider,
            cleanTitle = parsed.title.ifBlank { result.name },
            year = parsed.year,
            streamOnly = streamOnly
        )
        synchronized(lock) {
            records[rec.infoHash] = rec
            states[rec.infoHash] = DownloadState(rec, "metadata", 0f, 0L, 0, 0L)
            saveRecordsLocked()
        }
        startSessionDownload(rec)
        ensureService(true)
        notifyListeners()
        return rec
    }

    private fun startSessionDownload(rec: DownloadRecord) {
        io.execute {
            if (synchronized(lock) { records.containsKey(rec.infoHash) }) {
                try {
                    session?.download(rec.magnet, saveDir, torrent_flags_t())
                } catch (e: Throwable) {
                    Log.e(TAG, "download ${rec.infoHash}", e)
                }
            }
        }
    }

    fun getRecord(infoHash: String): DownloadRecord? = synchronized(lock) { records[infoHash] }
    fun getStates(): List<DownloadState> = synchronized(lock) { states.values.sortedByDescending { it.record.addedAt } }
    fun getHandle(infoHash: String): TorrentHandle? {
        return try {
            session?.find(Sha1Hash.parseHex(infoHash))
        } catch (e: Throwable) {
            null
        }
    }

    fun getTorrentInfo(infoHash: String): TorrentInfo? {
        val h = getHandle(infoHash) ?: return null
        return try {
            if (h.isValid) h.torrentFile() else null
        } catch (e: Throwable) {
            null
        }
    }

    fun fullPath(infoHash: String, fileIndex: Int): File? {
        val rec = getRecord(infoHash) ?: return null
        val f = rec.files.firstOrNull { it.index == fileIndex } ?: return null
        val file = File(saveDir, f.path)
        val root = saveDir.canonicalPath
        return if (file.canonicalPath.startsWith(root)) file else null
    }

    fun prioritizeFile(infoHash: String, fileIndex: Int) {
        val h = getHandle(infoHash) ?: return
        try {
            if (h.isValid) h.filePriority(fileIndex, Priority.TOP_PRIORITY)
        } catch (_: Throwable) {}
    }

    fun pause(infoHash: String) {
        val rec = synchronized(lock) {
            val r = records[infoHash] ?: return
            r.paused = true
            saveRecordsLocked()
            r
        }
        pausedApplied.add(infoHash)
        try { getHandle(infoHash)?.pause() } catch (_: Throwable) {}
        updateStatePaused(rec)
        notifyListeners()
        ensureServiceIfNeeded()
    }

    fun resume(infoHash: String) {
        val rec = synchronized(lock) {
            val r = records[infoHash] ?: return
            r.paused = false
            saveRecordsLocked()
            r
        }
        pausedApplied.remove(infoHash)
        val h = getHandle(infoHash)
        if (h != null && h.isValid) {
            try { h.resume() } catch (_: Throwable) {}
        } else {
            startSessionDownload(rec)
        }
        updateStatePaused(rec)
        notifyListeners()
        ensureService(true)
    }

    fun prefetchForCast(infoHash: String, fileIndex: Int, startBytes: Long = 1536L * 1024L, endBytes: Long = 1024L * 1024L, timeoutMs: Long = 65000L): Boolean {
        val h = getHandle(infoHash) ?: return false
        val ti = try { if (h.isValid) h.torrentFile() else null } catch (_: Throwable) { null } ?: return false
        val rec = getRecord(infoHash)
        val fileSize = try { ti.files().fileSize(fileIndex) } catch (_: Throwable) { 0L }
        if (fileSize <= 0L) return false
        val fileOffset = try { ti.files().fileOffset(fileIndex) } catch (_: Throwable) { 0L }
        val pieceLen = ti.pieceLength().coerceAtLeast(1)
        val totalPieces = ti.numPieces().coerceAtLeast(1)
        val sFirst = (fileOffset / pieceLen).toInt().coerceIn(0, totalPieces - 1)
        val sLast = ((fileOffset + minOf(startBytes, fileSize) - 1L) / pieceLen).toInt().coerceIn(sFirst, totalPieces - 1)
        val eFirst = ((fileOffset + (fileSize - minOf(endBytes, fileSize)).coerceAtLeast(0L)) / pieceLen).toInt().coerceIn(0, totalPieces - 1)
        val eLast = ((fileOffset + fileSize - 1L) / pieceLen).toInt().coerceIn(eFirst, totalPieces - 1)
        val wanted = LinkedHashSet<Int>()
        for (p in sFirst..sLast) wanted.add(p)
        for (p in eFirst..eLast) wanted.add(p)
        try { h.filePriority(fileIndex, Priority.DEFAULT) } catch (_: Throwable) {}
        if (rec?.streamOnly == true) {
            val total = try { h.torrentFile()?.numPieces() ?: totalPieces } catch (_: Throwable) { totalPieces }
            for (p in 0 until total) {
                if (p !in wanted) {
                    try { h.piecePriority(p, Priority.IGNORE) } catch (_: Throwable) {}
                }
            }
        }
        for (p in wanted) {
            try {
                h.piecePriority(p, Priority.TOP_PRIORITY)
                h.setPieceDeadline(p, 1500)
            } catch (_: Throwable) {}
        }
        val deadline = System.currentTimeMillis() + timeoutMs
        var lastDeadlineSet = 0L
        while (System.currentTimeMillis() < deadline) {
            val pieces = try { h.status(TorrentHandle.QUERY_PIECES).pieces() } catch (_: Throwable) { null }
            if (pieces != null) {
                var missing = false
                for (p in wanted) {
                    if (!pieces.getBit(p)) { missing = true; break }
                }
                if (!missing) return true
            }
            val now = System.currentTimeMillis()
            if (now - lastDeadlineSet > 2500L) {
                lastDeadlineSet = now
                for (p in wanted) {
                    val have = try { pieces?.getBit(p) ?: false } catch (_: Throwable) { false }
                    if (!have) {
                        try {
                            h.piecePriority(p, Priority.TOP_PRIORITY)
                            h.setPieceDeadline(p, 1500)
                        } catch (_: Throwable) {}
                    }
                }
            }
            try { Thread.sleep(250) } catch (_: InterruptedException) { return false }
        }
        return false
    }

    fun remove(infoHash: String, deleteData: Boolean) {
        val rec: DownloadRecord?
        synchronized(lock) {
            rec = records.remove(infoHash)
            states.remove(infoHash)
            pausedApplied.remove(infoHash)
            saveRecordsLocked()
        }
        if (rec != null) {
            val h = getHandle(infoHash)
            if (h != null && h.isValid) {
                try { session?.remove(h) } catch (_: Throwable) {}
            }
            if (deleteData) {
                deleteFilesFor(rec)
            }
        }
        notifyListeners()
        ensureServiceIfNeeded()
    }

    private fun safeDelete(file: File, rootPrefix: String) {
        try {
            val canonical = file.canonicalPath
            if (canonical.startsWith(rootPrefix)) {
                if (file.isDirectory) file.deleteRecursively() else file.delete()
            }
        } catch (_: Throwable) {}
    }

    fun addListener(listener: (List<DownloadState>) -> Unit) {
        listeners.addIfAbsent(listener)
        listener(getStates())
    }

    fun removeListener(listener: (List<DownloadState>) -> Unit) {
        listeners.remove(listener)
    }

    private fun updateStatePaused(rec: DownloadRecord) {
        synchronized(lock) {
            val prev = states[rec.infoHash]
            val status = if (rec.paused) "paused" else if (rec.completed) "completed" else if (rec.files.isEmpty()) "metadata" else "downloading"
            states[rec.infoHash] = DownloadState(rec, status, prev?.progress ?: 0f, 0L, 0, prev?.downloaded ?: 0L, prev?.error)
        }
    }

    private fun updateState(
        infoHash: String,
        status: String,
        progress: Float,
        speed: Long,
        peers: Int,
        downloaded: Long,
        error: String?
    ) {
        synchronized(lock) {
            val rec = records[infoHash] ?: return
            states[infoHash] = DownloadState(rec, status, progress, speed, peers, downloaded, error)
        }
    }

    private fun notifyListeners() {
        val list = getStates()
        main.post {
            for (l in listeners) {
                try { l(list) } catch (_: Throwable) {}
            }
        }
    }

    private fun ensureServiceIfNeeded() {
        val active = synchronized(lock) {
            states.values.any { s ->
                val r = s.record
                !r.paused && !r.completed && s.status in setOf("metadata", "downloading", "searching", "checking")
            }
        }
        ensureService(active)
    }

    private fun ensureService(active: Boolean) {
        val ctx = appContext ?: return
        synchronized(this) {
            if (active && !serviceStarted) {
                serviceStarted = true
                try {
                    ContextCompat.startForegroundService(ctx, Intent(ctx, DownloadService::class.java))
                } catch (e: Throwable) {
                    serviceStarted = false
                    Log.w(TAG, "No se pudo iniciar el servicio", e)
                }
            } else if (!active && serviceStarted) {
                serviceStarted = false
                try { ctx.stopService(Intent(ctx, DownloadService::class.java)) } catch (_: Throwable) {}
            }
        }
    }

    private fun pollLoop() {
        while (running) {
            try {
                pollOnce()
            } catch (e: Throwable) {
                Log.w(TAG, "poll", e)
            }
            try {
                Thread.sleep(1000)
            } catch (_: InterruptedException) {
                break
            }
        }
    }

    private fun pollOnce() {
        val s = session ?: return
        val snapshot = synchronized(lock) { records.values.toList() }
        for (rec in snapshot) {
            val handle = getHandle(rec.infoHash)
            if (handle == null || !handle.isValid) {
                updateState(rec.infoHash, if (rec.paused) "paused" else "metadata", 0f, 0L, 0, 0L, null)
                continue
            }
            if (rec.paused) {
                if (pausedApplied.add(rec.infoHash)) {
                    try { handle.pause() } catch (_: Throwable) {}
                }
            } else {
                pausedApplied.remove(rec.infoHash)
            }

            val status = try { handle.status(true) } catch (e: Throwable) { null } ?: continue

            if (status.hasMetadata() && rec.files.isEmpty()) {
                try {
                    val ti = handle.torrentFile()
                    if (ti != null) {
                        val fs = ti.files()
                        val files = ArrayList<TorrentFileInfo>()
                        var primary: Int? = null
                        var bestLen = -1L
                        for (i in 0 until ti.numFiles()) {
                            val name = fs.fileName(i)
                            val video = MediaUtils.isVideoFile(name)
                            val audio = MediaUtils.isAudioFile(name)
                            val playable = MediaUtils.isPlayableFile(name)
                            val sample = MediaUtils.isSampleFile(name)
                            val info = TorrentFileInfo(
                                index = i,
                                name = name,
                                path = fs.filePath(i),
                                length = fs.fileSize(i),
                                video = video,
                                audio = audio,
                                subtitle = MediaUtils.isSubtitleFile(name),
                                playable = playable,
                                sample = sample
                            )
                            files.add(info)
                        }
                        if (rec.streamOnly) {
                            for (info in files) {
                                val keepSub = info.subtitle && MediaUtils.subtitleMimeFor(info.name) != null
                                try {
                                    handle.filePriority(info.index, if (keepSub) Priority.DEFAULT else Priority.IGNORE)
                                } catch (_: Throwable) {}
                            }
                        }
                        val candidates = files.filter { it.playable && !it.sample }.ifEmpty { files.filter { it.playable } }
                        val videos = candidates.filter { it.video }.ifEmpty { candidates }
                        val best = videos.maxByOrNull { it.length }
                        primary = best?.index
                        val parsed = try { MediaUtils.parseReleaseName(status.name().ifBlank { rec.name }) } catch (e: Throwable) { ParsedRelease(status.name().ifBlank { rec.name }, null, null, null) }
                        synchronized(lock) {
                            rec.files = files
                            rec.primaryFile = primary
                            rec.size = ti.totalSize()
                            val tname = status.name()
                            if (!tname.isNullOrBlank()) rec.name = tname
                            rec.cleanTitle = parsed.title.ifBlank { rec.name }
                            rec.year = parsed.year
                            saveRecordsLocked()
                        }
                    }
                } catch (e: Throwable) {
                    Log.w(TAG, "metadata ${rec.infoHash}", e)
                }
            }

            val finished = status.isFinished()
            if (finished && !rec.completed) {
                synchronized(lock) {
                    rec.completed = true
                    saveRecordsLocked()
                }
            }
            val ec = status.errorCode()
            val isErr = ec != null && ec.isError
            val stateStr = when {
                isErr -> "error"
                rec.paused -> "paused"
                !status.hasMetadata() -> "metadata"
                finished -> "completed"
                status.state() == TorrentStatus.State.CHECKING_FILES || status.state() == TorrentStatus.State.CHECKING_RESUME_DATA -> "checking"
                status.numPeers() == 0 -> if (rec.files.isEmpty()) "metadata" else "searching"
                else -> "downloading"
            }
            var speed = status.downloadPayloadRate().toLong()
            if (speed <= 0) speed = status.downloadRate().toLong()
            updateState(rec.infoHash, stateStr, status.progress(), speed, status.numPeers(), status.totalDone(), if (isErr) ec?.message else null)
        }
        notifyListeners()
        ensureServiceIfNeeded()
    }

    // ---------- persistencia ----------

    private fun loadRecords() {
        val p = prefs ?: return
        val raw = p.getString("records", null) ?: return
        try {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val hash = o.optString("infoHash")
                if (hash.isBlank()) continue
                val filesArr = o.optJSONArray("files") ?: JSONArray()
                val files = ArrayList<TorrentFileInfo>()
                for (j in 0 until filesArr.length()) {
                    val fo = filesArr.optJSONObject(j) ?: continue
                    files.add(
                        TorrentFileInfo(
                            index = fo.optInt("index"),
                            name = fo.optString("name"),
                            path = fo.optString("path"),
                            length = fo.optLong("length"),
                            video = fo.optBoolean("video"),
                            audio = fo.optBoolean("audio"),
                            subtitle = fo.optBoolean("subtitle"),
                            playable = fo.optBoolean("playable"),
                            sample = fo.optBoolean("sample")
                        )
                    )
                }
                val rec = DownloadRecord(
                    infoHash = hash,
                    name = o.optString("name", hash),
                    magnet = o.optString("magnet"),
                    size = o.optLong("size"),
                    category = o.optString("category", "other"),
                    provider = o.optString("provider", "manual"),
                    addedAt = o.optLong("addedAt", System.currentTimeMillis()),
                    files = files,
                    primaryFile = if (o.has("primaryFile") && !o.isNull("primaryFile")) o.optInt("primaryFile") else null,
                    paused = o.optBoolean("paused"),
                    completed = o.optBoolean("completed"),
                    cleanTitle = o.optString("cleanTitle").ifBlank { null },
                    year = if (o.has("year") && !o.isNull("year")) o.optInt("year") else null,
                    streamOnly = o.optBoolean("streamOnly")
                )
                if (rec.magnet.isBlank()) continue
                records[rec.infoHash] = rec
                val st = when {
                    rec.paused -> "paused"
                    rec.completed -> "completed"
                    rec.files.isEmpty() -> "metadata"
                    else -> "downloading"
                }
                states[rec.infoHash] = DownloadState(rec, st, if (rec.completed) 1f else 0f, 0L, 0, 0L)
            }
            val stale = records.values.filter { it.streamOnly }
            if (stale.isNotEmpty()) {
                for (rec in stale) {
                    deleteFilesFor(rec)
                    records.remove(rec.infoHash)
                    states.remove(rec.infoHash)
                }
                saveRecordsLocked()
            }
        } catch (e: Throwable) {
            Log.w(TAG, "loadRecords", e)
        }
    }

    private fun saveRecordsLocked() {
        val p = prefs ?: return
        try {
            val arr = JSONArray()
            for (rec in records.values) {
                val o = JSONObject()
                o.put("infoHash", rec.infoHash)
                o.put("name", rec.name)
                o.put("magnet", rec.magnet)
                o.put("size", rec.size)
                o.put("category", rec.category)
                o.put("provider", rec.provider)
                o.put("addedAt", rec.addedAt)
                o.put("primaryFile", rec.primaryFile ?: JSONObject.NULL)
                o.put("paused", rec.paused)
                o.put("completed", rec.completed)
                o.put("cleanTitle", rec.cleanTitle ?: JSONObject.NULL)
                o.put("year", rec.year ?: JSONObject.NULL)
                o.put("streamOnly", rec.streamOnly)
                val filesArr = JSONArray()
                for (f in rec.files) {
                    val fo = JSONObject()
                    fo.put("index", f.index)
                    fo.put("name", f.name)
                    fo.put("path", f.path)
                    fo.put("length", f.length)
                    fo.put("video", f.video)
                    fo.put("audio", f.audio)
                    fo.put("subtitle", f.subtitle)
                    fo.put("playable", f.playable)
                    fo.put("sample", f.sample)
                    filesArr.put(fo)
                }
                o.put("files", filesArr)
                arr.put(o)
            }
            p.edit().putString("records", arr.toString()).apply()
        } catch (e: Throwable) {
            Log.w(TAG, "saveRecords", e)
        }
    }
}
